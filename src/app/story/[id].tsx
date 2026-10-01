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

function StoryVideoLayer({
  src,
  isPaused,
  onFinished,
}: {
  src: string;
  isPaused: boolean;
  onFinished: () => void;
}) {
  const resolved = api.resolveMediaUrl(src);
  const player = useVideoPlayer(resolved, (p) => {
    p.loop = false;
    p.play();
  });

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
    const sub = player.addListener('playToEnd', () => {
      onFinished();
    });
    return () => sub.remove();
  }, [player, onFinished]);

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

  const effectiveId = (id === 'me' && authUser?.id) ? authUser.id : (id ?? 'u1');
  const [targetUser, setTargetUser] = useState<any>(
    (id === 'me' || id === authUser?.id) && authUser ? authUser : fallbackUser
  );
  const [stories, setStories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [storyIndex, setStoryIndex] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [isPaused, setIsPaused] = useState(false);

  const progressAnim = useRef(new Animated.Value(0)).current;

  // Load user profile and live stories
  useEffect(() => {
    if (!effectiveId) return;
    let isMounted = true;

    // 1. Fetch user profile
    if ((effectiveId === authUser?.id || id === 'me') && authUser) {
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
        }
      })
      .catch(() => {
        if (isMounted) {
          setStories(videos.slice(0, 3));
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [effectiveId, authUser]);

  const currentStory = stories[storyIndex] ?? stories[0];

  const handleNext = useCallback(() => {
    if (storyIndex < stories.length - 1) {
      setStoryIndex((prev) => prev + 1);
    } else {
      router.back();
    }
  }, [storyIndex, stories.length]);

  const handlePrev = useCallback(() => {
    if (storyIndex > 0) {
      setStoryIndex((prev) => prev - 1);
    }
  }, [storyIndex]);

  const isVideoStory = Boolean(
    currentStory &&
      (currentStory.kind === 'video' ||
        (currentStory.playbackUrl &&
          (currentStory.playbackUrl.endsWith('.mp4') ||
            currentStory.playbackUrl.includes('.m3u8') ||
            currentStory.playbackUrl.includes('cloudflarestream'))))
  );

  useEffect(() => {
    progressAnim.setValue(0);
    if (isPaused || isVideoStory) return;

    const anim = Animated.timing(progressAnim, {
      toValue: 1,
      duration: DEFAULT_PHOTO_DURATION,
      useNativeDriver: false,
    });

    anim.start(({ finished }) => {
      if (finished) {
        handleNext();
      }
    });

    return () => anim.stop();
  }, [storyIndex, isPaused, isVideoStory, handleNext, progressAnim]);

  useEffect(() => {
    if (currentStory?.id) {
      api.recordView(currentStory.id);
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

  const mediaUri = currentStory?.playbackUrl || currentStory?.thumbnailUrl || currentStory?.poster || '';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />

      {/* Story Media Background */}
      {isVideoStory && mediaUri ? (
        <StoryVideoLayer
          key={currentStory.id || storyIndex}
          src={mediaUri}
          isPaused={isPaused}
          onFinished={handleNext}
        />
      ) : (
        <Image
          source={resolveAsset(mediaUri)}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      )}

      {/* Tap Handlers */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPressIn={() => setIsPaused(true)}
        onPressOut={() => setIsPaused(false)}
      >
        <View style={styles.touchGrid}>
          <Pressable style={styles.touchLeft} onPress={handlePrev} />
          <Pressable style={styles.touchRight} onPress={handleNext} />
        </View>
      </Pressable>

      <View style={[styles.safeOverlay, { paddingTop: topPadding + 6 }]} pointerEvents="box-none">
        {/* Top Header Section */}
        <View style={styles.topContainer}>
          {/* Progress Bars */}
          <View style={styles.barsRow}>
            {stories.map((s, idx) => {
              let widthInterpolation: any = '0%';
              if (idx < storyIndex) widthInterpolation = '100%';
              else if (idx === storyIndex) {
                if (isVideoStory) {
                  widthInterpolation = '100%';
                } else {
                  widthInterpolation = progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  });
                }
              }

              return (
                <View key={s.id || idx} style={styles.barTrack}>
                  <Animated.View style={[styles.barFill, { width: widthInterpolation }]} />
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
