import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  TextInput,
  Animated,
  StatusBar,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useLocalSearchParams, router } from 'expo-router';
import { X, Heart, Send } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Avatar } from '../../components/ui/Avatar';
import { getUser } from '../../data/users';
import { videos } from '../../data/videos';
import { resolveAsset } from '../../data/assets';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api/client';

const DEFAULT_PHOTO_DURATION = 5000;

interface StoryVideoLayerProps {
  src: string;
  isPaused: boolean;
  onFinished: () => void;
  onProgress: (fraction: number) => void;
  expectedDuration?: number;
}

function StoryVideoLayer({
  src,
  isPaused,
  onFinished,
  onProgress,
  expectedDuration,
}: StoryVideoLayerProps) {
  const resolved = api.resolveMediaUrl(src);
  const player = useVideoPlayer(resolved, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.05;
    p.play();
  });

  const finishedRef = useRef(false);

  const triggerFinished = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onProgress(1);
    onFinished();
  }, [onFinished, onProgress]);

  useEffect(() => {
    if (!player) return;
    if (isPaused) {
      player.pause();
    } else {
      player.play();
    }
  }, [player, isPaused]);

  useEffect(() => {
    if (!player) return;

    // Reset finished state for new video
    finishedRef.current = false;
    onProgress(0);

    const endSub = player.addListener('playToEnd', () => {
      triggerFinished();
    });

    const timeSub = player.addListener('timeUpdate', ({ currentTime }) => {
      const dur = player.duration || expectedDuration || 0;
      if (dur > 0) {
        const fraction = Math.min(1, Math.max(0, currentTime / dur));
        onProgress(fraction);

        if (currentTime >= dur - 0.2 && dur > 0.8) {
          triggerFinished();
        }
      }
    });

    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'error') {
        console.warn('Story video playback error for:', resolved);
        setTimeout(triggerFinished, 1500);
      }
    });

    // Safety timeout: if stream hangs or duration is missing, advance after 15s
    const maxDur = expectedDuration ? (expectedDuration + 2) * 1000 : 18000;
    const fallbackTimer = setTimeout(() => {
      triggerFinished();
    }, maxDur);

    return () => {
      endSub.remove();
      timeSub.remove();
      statusSub.remove();
      clearTimeout(fallbackTimer);
    };
  }, [player, triggerFinished, onProgress, resolved, expectedDuration]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
    />
  );
}

function formatStoryTime(dateVal?: any): string {
  if (!dateVal) return 'Just now';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';

  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.max(0, Math.floor(diffMs / 1000));
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);

  if (diffHour >= 1) {
    return `${diffHour}h ago`;
  }
  if (diffMin >= 1) {
    return `${diffMin}m ago`;
  }
  return 'Just now';
}

export default function StoryViewerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fallbackUser = getUser(id ?? 'u1');
  const { toast, user: authUser } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const effectiveId = (id === 'me' && authUser?.id && authUser.id !== 'guest') ? authUser.id : (id ?? 'u1');
  const [targetUser, setTargetUser] = useState<any>(
    (id === 'me' || id === authUser?.id) && authUser && authUser.id !== 'guest' ? authUser : fallbackUser
  );
  const [stories, setStories] = useState<any[]>([]);
  const [allStoryGroups, setAllStoryGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [storyIndex, setStoryIndex] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [isPaused, setIsPaused] = useState(false);

  const progressAnim = useRef(new Animated.Value(0)).current;
  const progressRef = useRef(0);

  // Fetch all stories for progressive user transitions
  useEffect(() => {
    api.getStories()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setAllStoryGroups(data);
        }
      })
      .catch(() => {});
  }, []);

  // Load user profile and live stories
  useEffect(() => {
    if (!effectiveId) return;
    let isMounted = true;

    // 1. Fetch user profile
    if ((effectiveId === authUser?.id || id === 'me') && authUser && authUser.id !== 'guest') {
      setTargetUser(authUser);
    } else {
      api.getUserProfile(effectiveId)
        .then((p: any) => {
          if (p && isMounted) {
            setTargetUser(p);
          }
        })
        .catch(() => {});
    }

    // 2. Fetch user's active stories
    api.getUserStories(effectiveId)
      .then((list: any[]) => {
        if (isMounted) {
          if (Array.isArray(list) && list.length > 0) {
            setStories(list);
          } else {
            // Fallback to sample stories
            setStories(videos.slice(0, 3));
          }
          progressRef.current = 0;
          progressAnim.setValue(0);
          setStoryIndex(0);
        }
      })
      .catch(() => {
        if (isMounted) {
          setStories(videos.slice(0, 3));
          progressRef.current = 0;
          progressAnim.setValue(0);
          setStoryIndex(0);
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [effectiveId, id, authUser, progressAnim]);

  const currentStory = stories[storyIndex] ?? stories[0];

  const handleNext = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setStoryIndex((prev) => {
      if (prev < stories.length - 1) {
        progressRef.current = 0;
        progressAnim.setValue(0);
        return prev + 1;
      } else {
        // Move to next creator's stories if available
        if (allStoryGroups.length > 0) {
          const currentGroupIndex = allStoryGroups.findIndex(
            (g) => g.user?.id === effectiveId || g.user?.id === id || (effectiveId === 'me' && g.user?.id === authUser?.id)
          );
          if (currentGroupIndex >= 0 && currentGroupIndex < allStoryGroups.length - 1) {
            const nextGroup = allStoryGroups[currentGroupIndex + 1];
            if (nextGroup?.user?.id) {
              router.replace(`/story/${nextGroup.user.id}` as any);
              return prev;
            }
          }
        }
        router.back();
        return prev;
      }
    });
  }, [stories.length, progressAnim, allStoryGroups, effectiveId, id, authUser?.id]);

  const handlePrev = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setStoryIndex((prev) => {
      if (prev > 0) {
        progressRef.current = 0;
        progressAnim.setValue(0);
        return prev - 1;
      } else {
        // If on the first story, navigate to previous user's story if available
        if (allStoryGroups.length > 0) {
          const currentGroupIndex = allStoryGroups.findIndex(
            (g) => g.user?.id === effectiveId || g.user?.id === id || (effectiveId === 'me' && g.user?.id === authUser?.id)
          );
          if (currentGroupIndex > 0) {
            const prevGroup = allStoryGroups[currentGroupIndex - 1];
            if (prevGroup?.user?.id) {
              router.replace(`/story/${prevGroup.user.id}` as any);
              return 0;
            }
          }
        }
        progressRef.current = 0;
        progressAnim.setValue(0);
        return 0;
      }
    });
  }, [progressAnim, allStoryGroups, effectiveId, id, authUser?.id]);

  const mediaUri =
    currentStory?.playbackUrl ||
    currentStory?.videoUri ||
    currentStory?.src ||
    currentStory?.thumbnailUrl ||
    currentStory?.poster ||
    '';

  const isPhotoUri =
    Boolean(mediaUri) &&
    (/\.(jpe?g|png|webp|heic|gif)(\?|$)/i.test(mediaUri) ||
      mediaUri.includes('images.unsplash.com') ||
      mediaUri.startsWith('data:image/'));

  const isVideoStory = Boolean(
    currentStory &&
      currentStory.kind !== 'photo' &&
      !isPhotoUri &&
      (currentStory.kind === 'video' ||
        currentStory.videoUri ||
        (currentStory.playbackUrl &&
          (currentStory.playbackUrl.endsWith('.mp4') ||
            currentStory.playbackUrl.includes('.m3u8') ||
            currentStory.playbackUrl.includes('cloudflarestream') ||
            currentStory.playbackUrl.includes('videodelivery.net'))))
  );

  // Reset progress indicator whenever active story index changes
  useEffect(() => {
    progressRef.current = 0;
    progressAnim.setValue(0);
  }, [storyIndex, progressAnim]);

  // Photo story automatic progress timer (resumes from current fraction on unpause)
  useEffect(() => {
    if (loading || stories.length === 0) return;
    if (isVideoStory) return;
    if (isPaused) return;

    progressRef.current = 0;
    progressAnim.setValue(0);

    const stepMs = 50;
    const stepFrac = stepMs / DEFAULT_PHOTO_DURATION;

    const interval = setInterval(() => {
      progressRef.current += stepFrac;
      if (progressRef.current >= 1) {
        clearInterval(interval);
        progressAnim.setValue(1);
        handleNext();
      } else {
        progressAnim.setValue(progressRef.current);
      }
    }, stepMs);

    return () => clearInterval(interval);
  }, [storyIndex, isPaused, isVideoStory, loading, stories.length, handleNext, progressAnim]);

  // Video story progress handler
  const handleVideoProgress = useCallback(
    (fraction: number) => {
      progressRef.current = fraction;
      progressAnim.setValue(fraction);
    },
    [progressAnim]
  );

  useEffect(() => {
    if (currentStory?.id) {
      api.recordView(currentStory.id).catch(() => {});
    }
  }, [currentStory?.id]);

  const handleSendReply = async () => {
    const trimmed = replyText.trim();
    if (!trimmed) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const recipientId = targetUser?.id || id;
    if (recipientId) {
      api.sendMessage({
        receiverId: recipientId,
        text: `Replying to your story: "${trimmed}"`,
      }).catch(() => {});
    }
    toast(`Reply sent to @${targetUser?.username || 'user'}`);
    setReplyText('');
  };

  const handleSendHeart = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const recipientId = targetUser?.id || id;
    if (recipientId) {
      api.sendMessage({
        receiverId: recipientId,
        text: '❤️',
      }).catch(() => {});
    }
    toast(`Reacted to @${targetUser?.username || 'user'}'s story`);
  };

  if (loading && stories.length === 0) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#ffffff" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />

      {/* Story Media Contained Below Status/Network Bar & Above Bottom Nav Bar */}
      <View
        style={{
          position: 'absolute',
          top: topPadding,
          left: 0,
          right: 0,
          bottom: Math.max(insets.bottom, 12),
          borderRadius: 16,
          overflow: 'hidden',
          backgroundColor: '#000000',
        }}
      >
        {isVideoStory && mediaUri ? (
          <StoryVideoLayer
            key={currentStory?.id || `story_video_${storyIndex}`}
            src={mediaUri}
            isPaused={isPaused}
            onProgress={handleVideoProgress}
            onFinished={handleNext}
            expectedDuration={currentStory?.duration ? Number(currentStory.duration) : undefined}
          />
        ) : (
          <Image
            key={currentStory?.id || `story_photo_${storyIndex}`}
            source={resolveAsset(mediaUri)}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
          />
        )}
      </View>

      {/* Tap & Hold Gesture Areas */}
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <View style={styles.touchGrid} pointerEvents="box-none">
          <Pressable
            style={styles.touchLeft}
            onPress={handlePrev}
            onPressIn={() => setIsPaused(true)}
            onPressOut={() => setIsPaused(false)}
          />
          <Pressable
            style={styles.touchRight}
            onPress={handleNext}
            onPressIn={() => setIsPaused(true)}
            onPressOut={() => setIsPaused(false)}
          />
        </View>
      </View>

      {/* UI Overlay */}
      <View
        style={[
          styles.safeOverlay,
          {
            paddingTop: topPadding + 10,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          },
        ]}
        pointerEvents="box-none"
      >
        {/* Top Header Section */}
        <View style={styles.topContainer}>
          {/* Segmented Progress Bars */}
          <View style={styles.barsRow}>
            {stories.map((s, idx) => {
              let barWidth: any = '0%';
              if (idx < storyIndex) {
                barWidth = '100%';
              } else if (idx === storyIndex) {
                barWidth = progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                  extrapolate: 'clamp',
                });
              } else {
                barWidth = '0%';
              }

              return (
                <View key={s.id || `bar_${idx}`} style={styles.barTrack}>
                  <Animated.View style={[styles.barFill, { width: barWidth }]} />
                </View>
              );
            })}
          </View>

          {/* User Info Header */}
          <View style={styles.userInfoRow}>
            <Avatar src={targetUser?.avatar} size={36} ring="story" />
            <View style={{ flex: 1 }}>
              <Text style={styles.userName}>{targetUser?.name || targetUser?.username}</Text>
              <Text style={styles.userTime} numberOfLines={1}>
                {formatStoryTime(currentStory?.createdAt)}
                {currentStory?.caption ? ` · ${currentStory.caption}` : ''}
              </Text>
            </View>
            <Pressable onPress={() => router.back()} style={styles.closeBtn} hitSlop={12}>
              <X size={24} color="#ffffff" />
            </Pressable>
          </View>
        </View>

        {/* Bottom Reply Bar */}
        <View style={styles.bottomBar}>
          <TextInput
            placeholder={`Reply to ${targetUser?.username || 'story'}...`}
            placeholderTextColor="rgba(255, 255, 255, 0.7)"
            value={replyText}
            onChangeText={setReplyText}
            style={styles.replyInput}
          />
          {replyText.length > 0 ? (
            <Pressable onPress={handleSendReply} style={styles.actionBtn}>
              <Send size={20} color="#ffffff" />
            </Pressable>
          ) : (
            <Pressable onPress={handleSendHeart} style={styles.actionBtn}>
              <Heart size={24} color="#ff3045" fill="#ff3045" />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  touchGrid: {
    flex: 1,
    flexDirection: 'row',
  },
  touchLeft: {
    width: '35%',
    height: '100%',
  },
  touchRight: {
    width: '65%',
    height: '100%',
  },
  safeOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
  },
  topContainer: {
    width: '100%',
    gap: 6,
  },
  barsRow: {
    flexDirection: 'row',
    gap: 4,
    width: '100%',
    paddingTop: 6,
  },
  barTrack: {
    flex: 1,
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#ffffff',
  },
  userInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  userName: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  userTime: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 11,
  },
  closeBtn: {
    padding: 6,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  replyInput: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    paddingHorizontal: 16,
    color: '#ffffff',
    fontSize: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  actionBtn: {
    padding: 8,
  },
});
