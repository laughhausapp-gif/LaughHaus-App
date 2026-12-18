import React, {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
  useEffect,
  ReactNode,
} from 'react';
import { AppState } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system/legacy';
import { api, ensureReadableLocalFile, compressVideoForUpload } from '../services/api/client';

const MAX_VIDEO_DURATION_SECONDS = 600; // 10 minutes cap (#22)
const MAX_VIDEO_FILE_BYTES = 500 * 1024 * 1024; // 500 MB cap (#22)

export type Destination = 'feed' | 'story' | 'both';

export interface ActiveUploadTask {
  id: string;
  media: {
    src: string;
    kind: 'video' | 'photo';
    edit?: any;
  };
  thumbnail?: string | null;
  caption: string;
  destination: Destination;
  location?: string | null;
  mentions?: string[];
  categories?: string[];
  permissions: Record<string, boolean>;
  progress: number;
  status: 'uploading' | 'processing' | 'completed' | 'failed';
  statusText: string;
  error?: string;
  createdAt: number;
}

interface UploadContextValue {
  activeTask: ActiveUploadTask | null;
  tasks: ActiveUploadTask[];
  completedUploadsCount: number;
  lastCompletedVideoId: string | null;
  preUploadVideo: (src: string) => void;
  startUpload: (params: {
    media: { src: string; kind: 'video' | 'photo'; edit?: any };
    thumbnail?: string | null;
    caption: string;
    destination: Destination;
    location?: string | null;
    mentions?: string[];
    categories?: string[];
    permissions: Record<string, boolean>;
  }) => string;
  retryUpload: (id?: string) => Promise<void>;
  dismissTask: (id?: string) => void;
  cancelUpload: (id?: string) => void;
}

const UploadContext = createContext<UploadContextValue | null>(null);

export function UploadProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<ActiveUploadTask[]>([]);
  const [completedUploadsCount, setCompletedUploadsCount] = useState(0);
  const [lastCompletedVideoId, setLastCompletedVideoId] = useState<string | null>(null);

  // Keep a ref of cancelled task IDs to prevent publishing if cancelled in-flight
  const cancelledIdsRef = useRef<Set<string>>(new Set());
  // Keep resumable checkpoints per task (already compressed file, uploaded cover, & uploaded Cloudflare videoId)
  const checkpointsRef = useRef<
    Map<string, { compressedSrc?: string; thumbnailUrl?: string; cfResult?: { videoId: string; streamId: string } }>
  >(new Map());
  // Keep auto-dismiss timers so tapping Retry cancels any pending dismissal
  const dismissTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  // Pre-upload cache: starts compressing & uploading while user types caption on /post
  const preUploadRef = useRef<{
    src: string;
    promise: Promise<{ videoId: string; streamId: string } | null>;
  } | null>(null);

  const preUploadVideo = useCallback((src: string) => {
    if (!src || src.startsWith('http://') || src.startsWith('https://')) return;
    if (preUploadRef.current?.src === src) return;

    const promise = (async () => {
      try {
        const token = await api.getAuthToken();
        if (!token) return null;
        const safeSrc = await ensureReadableLocalFile(src, 'mp4');
        const compressedSrc = await compressVideoForUpload(safeSrc);
        return await api.uploadVideoToCloudflare(compressedSrc);
      } catch {
        return null;
      }
    })();

    preUploadRef.current = { src, promise };
  }, []);

  const activeTask = tasks.length > 0 ? tasks[0] : null;

  const updateTask = useCallback((id: string, updates: Partial<ActiveUploadTask>) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );
  }, []);

  const dismissTask = useCallback((id?: string) => {
    if (id && dismissTimersRef.current.has(id)) {
      clearTimeout(dismissTimersRef.current.get(id)!);
      dismissTimersRef.current.delete(id);
    }
    if (id) checkpointsRef.current.delete(id);
    setTasks((prev) => {
      if (!id) return prev.slice(1);
      return prev.filter((t) => t.id !== id);
    });
  }, []);

  const cancelUpload = useCallback((id?: string) => {
    const targetId = id || activeTask?.id;
    if (targetId) {
      cancelledIdsRef.current.add(targetId);
      dismissTask(targetId);
    }
  }, [activeTask, dismissTask]);

  const executeUpload = useCallback(async (task: ActiveUploadTask) => {
    try {
      updateTask(task.id, {
        progress: 10,
        status: 'uploading',
        statusText: 'Preparing upload...',
        error: undefined,
      });

      if (cancelledIdsRef.current.has(task.id)) return;

      const safeMediaSrc = await ensureReadableLocalFile(
        task.media.src,
        task.media.kind === 'photo' ? 'jpg' : 'mp4'
      );

      // #22: Pre-upload validation (10-minute duration cap & 500 MB file size cap)
      if (task.media.kind === 'video') {
        const dur = Number(task.media.edit?.duration || 0);
        if (dur > MAX_VIDEO_DURATION_SECONDS) {
          throw new Error('Video exceeds the 10-minute maximum duration limit. Please trim it and retry.');
        }
        try {
          const info = await FileSystem.getInfoAsync(safeMediaSrc);
          if (info.exists && 'size' in info && typeof info.size === 'number' && info.size > MAX_VIDEO_FILE_BYTES) {
            throw new Error('Video file is larger than the 500 MB upload limit. Please choose a smaller clip.');
          }
        } catch (sizeErr: any) {
          if (sizeErr?.message?.includes('500 MB')) throw sizeErr;
        }
      }

      if (task.media.kind === 'video') {
        const tags = (task.caption.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.substring(1));
        const explicitMentions = task.mentions || [];
        const captionMentions = (task.caption.match(/@[a-zA-Z0-9_.]+/g) || []).map((m) => m.substring(1));
        const combinedMentions = Array.from(new Set([...explicitMentions, ...captionMentions]));
        const combinedMediaEdit = {
          ...task.media.edit,
          ...(task.location ? { location: task.location } : {}),
        };

        let cfResult: { videoId: string; streamId: string } | null =
          checkpointsRef.current.get(task.id)?.cfResult || null;
        let publishedVideoId: string | null = cfResult?.videoId || null;

        // Upload custom video cover/thumbnail if user selected one
        let uploadedThumbnailUrl: string | undefined = checkpointsRef.current.get(task.id)?.thumbnailUrl;
        if (!uploadedThumbnailUrl && task.thumbnail) {
          if (
            task.thumbnail.startsWith('http://') ||
            task.thumbnail.startsWith('https://') ||
            task.thumbnail.startsWith('/media/')
          ) {
            uploadedThumbnailUrl = task.thumbnail;
          } else {
            try {
              updateTask(task.id, { statusText: 'Uploading cover image...' });
              const thumbRes = await api.uploadThumbnail(task.thumbnail);
              if (thumbRes?.url) {
                uploadedThumbnailUrl = thumbRes.url;
                checkpointsRef.current.set(task.id, {
                  ...checkpointsRef.current.get(task.id),
                  thumbnailUrl: thumbRes.url,
                });
              }
            } catch (thumbErr) {
              console.warn('Custom thumbnail upload failed, falling back to default:', thumbErr);
            }
          }
        }

        // Check if pre-upload for this exact video is already running or finished!
        if (!cfResult && preUploadRef.current && preUploadRef.current.src === task.media.src) {
          updateTask(task.id, {
            progress: 70,
            statusText: 'Finishing background upload...',
          });
          const preResult = await preUploadRef.current.promise.catch(() => null);
          preUploadRef.current = null;
          if (preResult) {
            cfResult = preResult;
            publishedVideoId = preResult.videoId;
            checkpointsRef.current.set(task.id, {
              ...checkpointsRef.current.get(task.id),
              cfResult: preResult,
            });
          }
        }

        if (!cfResult) {
          // Resume from already-compressed file if available from a previous attempt
          let compressedSrc = checkpointsRef.current.get(task.id)?.compressedSrc;
          if (!compressedSrc) {
            updateTask(task.id, {
              progress: 12,
              statusText: 'Optimizing video for fast upload...',
            });
            compressedSrc = await compressVideoForUpload(safeMediaSrc, (compPct) => {
              if (cancelledIdsRef.current.has(task.id)) return;
              const scaled = 12 + Math.round(compPct * 0.18); // 12% -> 30%
              updateTask(task.id, {
                progress: scaled,
                statusText: `Optimizing video (${compPct}%)...`,
              });
            });
            checkpointsRef.current.set(task.id, {
              ...checkpointsRef.current.get(task.id),
              compressedSrc,
            });
          }

          if (cancelledIdsRef.current.has(task.id)) return;

          updateTask(task.id, {
            progress: 30,
            statusText: 'Uploading video...',
          });

          // Try Cloudflare direct upload with 1 automatic silent retry on transient network drop
          let cfSuccess = false;
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              cfResult = await api.uploadVideoToCloudflare(compressedSrc, (pct) => {
                if (cancelledIdsRef.current.has(task.id)) return;
                const scaled = 30 + Math.round(pct * 0.62); // 30% -> 92%
                updateTask(task.id, {
                  progress: Math.min(92, scaled),
                  statusText: pct >= 90 ? 'Finalizing video...' : `Uploading (${pct}%)`,
                });
              });
              if (cfResult) {
                publishedVideoId = cfResult.videoId;
                checkpointsRef.current.set(task.id, {
                  ...checkpointsRef.current.get(task.id),
                  cfResult,
                });
                cfSuccess = true;
                break;
              }
            } catch (cfErr) {
              console.warn(`Cloudflare upload attempt ${attempt + 1} failed:`, cfErr);
              if (attempt === 0 && !cancelledIdsRef.current.has(task.id)) {
                updateTask(task.id, { statusText: 'Reconnecting upload...' });
                await new Promise((r) => setTimeout(r, 2000));
              }
            }
          }

          if (!cfSuccess) {
            updateTask(task.id, {
              progress: 55,
              statusText: 'Uploading via backup server...',
            });
            const fallbackRes = await api.uploadMediaFile(compressedSrc, 'video', {
              caption: task.caption,
              destination: task.destination,
              tags,
              categories: task.categories,
              mentions: combinedMentions,
              mediaEdit: combinedMediaEdit,
              duration: task.media.edit?.duration,
              thumbnailUrl: uploadedThumbnailUrl,
              allowComments: task.permissions['Allow comments'],
              allowDuet: task.permissions['Allow Duet'],
              allowStitch: task.permissions['Allow Stitch'],
            });
            publishedVideoId = fallbackRes?.id || fallbackRes?.video?.id || null;
            cfResult = null;
          }
        }

        if (cancelledIdsRef.current.has(task.id)) return;

        if (cfResult) {
          // 2. Publish post metadata
          updateTask(task.id, {
            progress: 93,
            status: 'processing',
            statusText: 'Publishing video...',
          });

          await api.publishVideo(cfResult.videoId, {
            caption: task.caption,
            destination: task.destination,
            tags,
            categories: task.categories,
            mentions: combinedMentions,
            mediaEdit: combinedMediaEdit,
            thumbnailUrl: uploadedThumbnailUrl,
            soundTitle: task.media.edit?.soundTitle,
            soundAuthor: task.media.edit?.soundAuthor,
            soundId: task.media.edit?.soundId,
            allowComments: task.permissions['Allow comments'],
            allowDuet: task.permissions['Allow Duet'],
            allowStitch: task.permissions['Allow Stitch'],
          });

          // 3. Brief poll (up to ~6s) for Cloudflare readiness; webhook finishes anything longer in background
          let isReady = false;
          let attempts = 0;
          const maxAttempts = 4;
          while (!isReady && attempts < maxAttempts) {
            attempts++;
            if (cancelledIdsRef.current.has(task.id)) return;
            await new Promise((r) => setTimeout(r, 1500));
            try {
              const statusRes = await api.checkVideoStatus(cfResult.videoId);
              if (statusRes?.ready) {
                isReady = true;
                break;
              }
            } catch (pollErr) {
              console.warn('Poll status error:', pollErr);
            }
            updateTask(task.id, {
              progress: Math.min(99, 93 + attempts),
              statusText: 'Processing video...',
            });
          }
        }

        if (publishedVideoId) {
          setLastCompletedVideoId(publishedVideoId);
        }
      } else {
        // Photo upload directly to backend
        updateTask(task.id, {
          progress: 45,
          statusText: 'Uploading photo...',
        });

        const tags = (task.caption.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.substring(1));
        const explicitMentions = task.mentions || [];
        const captionMentions = (task.caption.match(/@[a-zA-Z0-9_.]+/g) || []).map((m) => m.substring(1));
        const combinedMentions = Array.from(new Set([...explicitMentions, ...captionMentions]));
        const combinedMediaEdit = {
          ...task.media.edit,
          ...(task.location ? { location: task.location } : {}),
        };

        const photoRes = await api.uploadMediaFile(safeMediaSrc, 'photo', {
          caption: task.caption,
          destination: task.destination,
          tags,
          categories: task.categories,
          mentions: combinedMentions,
          mediaEdit: combinedMediaEdit,
          allowComments: task.permissions['Allow comments'],
          allowDuet: task.permissions['Allow Duet'],
          allowStitch: task.permissions['Allow Stitch'],
        });
        const photoId = photoRes?.id || photoRes?.video?.id || null;
        if (photoId) {
          setLastCompletedVideoId(photoId);
        }
      }

      if (cancelledIdsRef.current.has(task.id)) return;

      // Mark completed & clean up checkpoint
      checkpointsRef.current.delete(task.id);
      updateTask(task.id, {
        progress: 100,
        status: 'completed',
        statusText: 'Post published!',
      });

      setCompletedUploadsCount((c) => c + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

      // Automatically dismiss the success pill after 3.5 seconds
      const successTimer = setTimeout(() => {
        dismissTask(task.id);
      }, 3500);
      dismissTimersRef.current.set(task.id, successTimer);
    } catch (err: any) {
      if (cancelledIdsRef.current.has(task.id)) return;
      console.warn('Background upload failed:', err?.message || err);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

      const lowerMsg = String(err?.message || '').toLowerCase();
      const isModerationBlock =
        lowerMsg.includes('community guidelines') || lowerMsg.includes('violates');

      if (isModerationBlock) {
        checkpointsRef.current.delete(task.id);
      }

      const friendlyError = isModerationBlock
        ? err?.message
        : lowerMsg.includes('network') || lowerMsg.includes('timed out')
        ? 'Connection interrupted. Tap Retry to resume.'
        : err?.message || 'Upload failed. Tap Retry to resume.';

      updateTask(task.id, {
        status: 'failed',
        statusText: isModerationBlock ? 'Post blocked' : 'Upload paused',
        error: friendlyError,
      });

      // Keep failed banner visible for 20s so user has plenty of time to tap Retry
      if (dismissTimersRef.current.has(task.id)) {
        clearTimeout(dismissTimersRef.current.get(task.id)!);
      }
      const errTimer = setTimeout(() => {
        dismissTask(task.id);
      }, 20000);
      dismissTimersRef.current.set(task.id, errTimer);
    }
  }, [updateTask, dismissTask]);

  const startUpload = useCallback(
    (params: {
      media: { src: string; kind: 'video' | 'photo'; edit?: any };
      thumbnail?: string | null;
      caption: string;
      destination: Destination;
      location?: string | null;
      mentions?: string[];
      categories?: string[];
      permissions: Record<string, boolean>;
    }): string => {
      const taskId = `upload_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newTask: ActiveUploadTask = {
        id: taskId,
        media: params.media,
        thumbnail: params.thumbnail,
        caption: params.caption,
        destination: params.destination,
        location: params.location,
        mentions: params.mentions,
        categories: params.categories,
        permissions: params.permissions,
        progress: 10,
        status: 'uploading',
        statusText: 'Preparing video...',
        createdAt: Date.now(),
      };

      setTasks((prev) => [...prev, newTask]);

      // Kick off background execution asynchronously
      setTimeout(() => {
        executeUpload(newTask);
      }, 50);

      return taskId;
    },
    [executeUpload]
  );

  const retryUpload = useCallback(
    async (id?: string) => {
      const target = id ? tasks.find((t) => t.id === id) : activeTask;
      if (!target) return;

      // Clear any pending auto-dismiss timer and prior cancel flag
      if (dismissTimersRef.current.has(target.id)) {
        clearTimeout(dismissTimersRef.current.get(target.id)!);
        dismissTimersRef.current.delete(target.id);
      }
      cancelledIdsRef.current.delete(target.id);

      const hasCheckpoint = Boolean(checkpointsRef.current.get(target.id)?.cfResult);
      updateTask(target.id, {
        progress: hasCheckpoint ? 92 : 25,
        status: 'uploading',
        statusText: hasCheckpoint ? 'Resuming publish...' : 'Resuming upload...',
        error: undefined,
      });

      await executeUpload(target);
    },
    [tasks, activeTask, updateTask, executeUpload]
  );

  // Auto-resume any upload interrupted by OS backgrounding when returning to foreground
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        const pausedTask = tasksRef.current.find(
          (t) => t.status === 'failed' && t.error?.toLowerCase().includes('connection interrupted')
        );
        if (pausedTask) {
          retryUpload(pausedTask.id);
        }
      }
    });
    return () => sub.remove();
  }, [retryUpload]);

  return (
    <UploadContext.Provider
      value={{
        activeTask,
        tasks,
        completedUploadsCount,
        lastCompletedVideoId,
        preUploadVideo,
        startUpload,
        retryUpload,
        dismissTask,
        cancelUpload,
      }}
    >
      {children}
    </UploadContext.Provider>
  );
}

export function useUpload() {
  const context = useContext(UploadContext);
  if (!context) {
    throw new Error('useUpload must be used within an UploadProvider');
  }
  return context;
}
