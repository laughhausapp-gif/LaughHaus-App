import React, {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
  ReactNode,
} from 'react';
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
  preUploadVideo: (src: string) => void;
  startUpload: (params: {
    media: { src: string; kind: 'video' | 'photo'; edit?: any };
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

  // Keep a ref of cancelled task IDs to prevent publishing if cancelled in-flight
  const cancelledIdsRef = useRef<Set<string>>(new Set());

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

        let cfResult: { videoId: string; streamId: string } | null = null;

        // Check if pre-upload for this exact video is already running or finished!
        if (preUploadRef.current && preUploadRef.current.src === task.media.src) {
          updateTask(task.id, {
            progress: 70,
            statusText: 'Finishing background upload...',
          });
          const preResult = await preUploadRef.current.promise.catch(() => null);
          preUploadRef.current = null;
          if (preResult) {
            cfResult = preResult;
          }
        }

        if (!cfResult) {
          // Compress video client-side first (70-85% smaller -> 4-6x faster upload)
          updateTask(task.id, {
            progress: 12,
            statusText: 'Optimizing video for fast upload...',
          });
          const compressedSrc = await compressVideoForUpload(safeMediaSrc, (compPct) => {
            if (cancelledIdsRef.current.has(task.id)) return;
            const scaled = 12 + Math.round(compPct * 0.18); // 12% -> 30%
            updateTask(task.id, {
              progress: scaled,
              statusText: `Optimizing video (${compPct}%)...`,
            });
          });

          if (cancelledIdsRef.current.has(task.id)) return;

          updateTask(task.id, {
            progress: 30,
            statusText: 'Uploading video...',
          });

          try {
            cfResult = await api.uploadVideoToCloudflare(compressedSrc, (pct) => {
              if (cancelledIdsRef.current.has(task.id)) return;
              const scaled = 30 + Math.round(pct * 0.62); // 30% -> 92%
              updateTask(task.id, {
                progress: Math.min(92, scaled),
                statusText: pct >= 90 ? 'Finalizing video...' : `Uploading (${pct}%)`,
              });
            });
          } catch (cfErr) {
            console.warn('Direct Cloudflare upload failed, fallback to server upload:', cfErr);
            updateTask(task.id, {
              progress: 55,
              statusText: 'Uploading video...',
            });
            await api.uploadMediaFile(compressedSrc, 'video', {
              caption: task.caption,
              destination: task.destination,
              tags,
              categories: task.categories,
              mentions: combinedMentions,
              mediaEdit: combinedMediaEdit,
              duration: task.media.edit?.duration,
              allowComments: task.permissions['Allow comments'],
              allowDuet: task.permissions['Allow Duet'],
              allowStitch: task.permissions['Allow Stitch'],
            });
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

        await api.uploadMediaFile(safeMediaSrc, 'photo', {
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
      }

      if (cancelledIdsRef.current.has(task.id)) return;

      // Mark completed
      updateTask(task.id, {
        progress: 100,
        status: 'completed',
        statusText: 'Post published!',
      });

      setCompletedUploadsCount((c) => c + 1);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

      // Automatically dismiss the success pill after 3.5 seconds
      setTimeout(() => {
        dismissTask(task.id);
      }, 3500);
    } catch (err: any) {
      if (cancelledIdsRef.current.has(task.id)) return;
      console.warn('Background upload failed:', err?.message || err);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

      updateTask(task.id, {
        status: 'failed',
        statusText: 'Upload failed',
        error: err?.message || 'Upload failed. Tap to retry.',
      });

      // #22: Auto-dismiss transient error banner after 7 seconds so it never blocks the UI forever
      setTimeout(() => {
        dismissTask(task.id);
      }, 7000);
    }
  }, [updateTask, dismissTask]);

  const startUpload = useCallback(
    (params: {
      media: { src: string; kind: 'video' | 'photo'; edit?: any };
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

      // Clear any prior cancel flag
      cancelledIdsRef.current.delete(target.id);

      updateTask(target.id, {
        progress: 10,
        status: 'uploading',
        statusText: 'Retrying upload...',
        error: undefined,
      });

      await executeUpload(target);
    },
    [tasks, activeTask, updateTask, executeUpload]
  );

  return (
    <UploadContext.Provider
      value={{
        activeTask,
        tasks,
        completedUploadsCount,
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
