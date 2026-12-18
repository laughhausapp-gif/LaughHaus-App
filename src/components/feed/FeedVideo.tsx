import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Dimensions,
  Animated,
  ActivityIndicator,
  AppState,
  AppStateStatus,
  Image as RNImage,
  PanResponder,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVideoPlayer, VideoView } from 'expo-video';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Stop, Rect } from 'react-native-svg';
import {
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  MoreHorizontal,
  Music,
  Plus,
  Play,
  Repeat2,
  Languages,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { router, usePathname, useNavigation } from 'expo-router';
import { Video } from '../../types';
import { getUser } from '../../data/users';
import { resolveAsset, SampleVideoUri } from '../../data/assets';
import { Avatar, VerifiedBadge } from '../ui/Avatar';
import { useApp } from '../../contexts/AppContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { api } from '../../services/api/client';
import {
  userInteractions,
  recordUserLike,
  recordUserSave,
  recordUserRepost,
} from '../../data/userInteractions';

const { width: WINDOW_WIDTH } = Dimensions.get('window');

interface FeedVideoProps {
  video: Video;
  isActive: boolean;
  shouldPreload?: boolean;
  itemHeight?: number;
  bottomInset?: number;
  isMuted?: boolean;
  onComments: () => void;
  onShare: () => void;
  onMore: () => void;
  onCreator?: () => void;
}

export function FeedVideo({
  video,
  isActive,
  shouldPreload,
  itemHeight,
  bottomInset = 0,
  isMuted = false,
  onComments,
  onShare,
  onMore,
  onCreator,
}: FeedVideoProps) {
  const { guard, toast } = useApp();
  const { prefs, t } = usePreferences();
  const insets = useSafeAreaInsets();
  const creator = getUser(video.userId);
  const textScale =
    prefs.textSize === 0 ? 0.9 : prefs.textSize === 2 ? 1.14 : prefs.textSize === 3 ? 1.28 : 1;

  const parseCount = (val: string | number) => {
    if (typeof val === 'number') return val;
    const clean = String(val).replace(/,/g, '');
    if (clean.endsWith('K') || clean.endsWith('k')) return Math.round(parseFloat(clean) * 1000);
    if (clean.endsWith('M') || clean.endsWith('m')) return Math.round(parseFloat(clean) * 1000000);
    return parseInt(clean, 10) || 0;
  };

  const [isPlaying, setIsPlaying] = useState(isActive);
  const [liked, setLiked] = useState((video.isLiked ?? false) || userInteractions.liked.has(video.id));
  const [likesCount, setLikesCount] = useState<number>(parseCount(video.likes));
  const [commentsCount, setCommentsCount] = useState<number>(parseCount(video.comments));
  const [saved, setSaved] = useState((video.isSaved ?? false) || userInteractions.saved.has(video.id));
  const [savedCount, setSavedCount] = useState<number>(parseCount(video.saves));
  const [reposted, setReposted] = useState(userInteractions.reposted.has(video.id));
  const [repostsCount, setRepostsCount] = useState<number>(parseCount(video.reposts));
  const [following, setFollowing] = useState(creator.isFollowing ?? false);
  const [showHeartBurst, setShowHeartBurst] = useState(false);
  const [hasLoadedFrame, setHasLoadedFrame] = useState(false);
  const [translatedCaption, setTranslatedCaption] = useState<string | null>(null);
  const [showingTranslation, setShowingTranslation] = useState(false);
  const [translatingCaption, setTranslatingCaption] = useState(false);

  useEffect(() => {
    setTranslatedCaption(null);
    setShowingTranslation(false);
    setTranslatingCaption(false);
  }, [video.id, prefs.language]);

  const handleToggleTranslateCaption = async () => {
    if (!video.caption?.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (showingTranslation) {
      setShowingTranslation(false);
      return;
    }
    if (translatedCaption) {
      setShowingTranslation(true);
      return;
    }
    setTranslatingCaption(true);
    try {
      const res = await api.translateText(video.caption, prefs.language);
      setTranslatedCaption(res.translatedText);
      setShowingTranslation(true);
    } catch {
      toast('Could not translate right now');
    } finally {
      setTranslatingCaption(false);
    }
  };
  const [isWide, setIsWide] = useState(
    Boolean(
      video.mediaEdit?.ratio === '16:9' ||
      video.mediaEdit?.ratio === '1:1' ||
      video.mediaEdit?.ratio === '4:3' ||
      (typeof video.mediaEdit?.aspectRatio === 'number' && video.mediaEdit.aspectRatio > 0.8)
    )
  );

  useEffect(() => {
    setHasLoadedFrame(false);
    if (video.poster && typeof video.poster === 'string' && (video.poster.startsWith('http') || video.poster.startsWith('file://'))) {
      RNImage.getSize(
        video.poster,
        (width, height) => {
          if (width && height && width / height > 0.8) {
            setIsWide(true);
          }
        },
        () => {}
      );
    }
  }, [video.id, video.poster]);

  useEffect(() => {
    setLiked((video.isLiked ?? false) || userInteractions.liked.has(video.id));
    setLikesCount(parseCount(video.likes));
    setCommentsCount(parseCount(video.comments));
    setSaved((video.isSaved ?? false) || userInteractions.saved.has(video.id));
    setSavedCount(parseCount(video.saves));
    setReposted(userInteractions.reposted.has(video.id));
    setRepostsCount(parseCount(video.reposts));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id]);

  useEffect(() => {
    if (video.comments !== undefined && video.comments !== null) {
      setCommentsCount(parseCount(video.comments));
    }
  }, [video.comments]);

  useEffect(() => {
    if (video.likes !== undefined && video.likes !== null) {
      setLikesCount(parseCount(video.likes));
    }
  }, [video.likes]);

  useEffect(() => {
    if (video.isLiked !== undefined) {
      setLiked(video.isLiked);
    }
  }, [video.isLiked]);

  useEffect(() => {
    if (video.saves !== undefined && video.saves !== null) {
      setSavedCount(parseCount(video.saves));
    }
  }, [video.saves]);

  useEffect(() => {
    if (video.isSaved !== undefined) {
      setSaved(video.isSaved);
    }
  }, [video.isSaved]);

  useEffect(() => {
    if (video.reposts !== undefined && video.reposts !== null) {
      setRepostsCount(parseCount(video.reposts));
    }
  }, [video.reposts]);

  // Filter overlay calculation
  let filterOverlayColor: string | null = null;
  const filterName = video.mediaEdit?.filter;
  switch (filterName) {
    case 'Warm':
      filterOverlayColor = 'rgba(255, 160, 40, 0.16)';
      break;
    case 'Golden':
      filterOverlayColor = 'rgba(245, 197, 66, 0.22)';
      break;
    case 'Cool':
      filterOverlayColor = 'rgba(47, 128, 237, 0.16)';
      break;
    case 'Vivid':
      filterOverlayColor = 'rgba(255, 40, 40, 0.10)';
      break;
    case 'Mono':
    case 'Noir':
      filterOverlayColor = 'rgba(30, 30, 30, 0.40)';
      break;
    case 'Fade':
      filterOverlayColor = 'rgba(255, 255, 255, 0.14)';
      break;
    case 'Film':
      filterOverlayColor = 'rgba(200, 160, 110, 0.20)';
      break;
    default:
      filterOverlayColor = null;
  }

  // Playback progress & scrubbing (#15)
  const [progress, setProgress] = useState(0);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(video.durationSeconds || 0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const isScrubbingRef = useRef(false);
  const userPausedRef = useRef(false);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Animations
  const heartScale = useRef(new Animated.Value(0)).current;
  const lastTapRef = useRef<number>(0);

  // Video source: only allocate decoder if active or preloaded, otherwise null
  const isPhoto = video.kind === 'photo';
  const shouldLoadSource = isActive || Boolean(shouldPreload);
  const videoSource = useMemo(() => {
    if (isPhoto || !shouldLoadSource) return null;
    return video.videoUri ? { uri: video.videoUri } : SampleVideoUri;
  }, [isPhoto, shouldLoadSource, video.videoUri]);

  const navigation = useNavigation();
  const [isFocused, setIsFocused] = useState(true);
  const pathname = usePathname();
  const [playerStatus, setPlayerStatus] = useState<string>('idle');

  useEffect(() => {
    const unsubFocus = navigation.addListener('focus', () => setIsFocused(true));
    const unsubBlur = navigation.addListener('blur', () => setIsFocused(false));
    return () => {
      unsubFocus();
      unsubBlur();
    };
  }, [navigation]);

  // Active if in main feed tab OR dedicated video detail screen
  const isVideoDetail = pathname.startsWith('/video');
  const isFeedTabActive = pathname === '/' || pathname === '/(tabs)' || pathname === '' || pathname === '/(tabs)/' || isVideoDetail;
  const shouldPlay = isActive && isFocused && isFeedTabActive && !isPhoto;

  // Expo Video Player
  const player = useVideoPlayer(videoSource, (p) => {
    p.loop = true;
    p.muted = Boolean(isMuted) || !shouldPlay;
    p.volume = isMuted || !shouldPlay ? 0 : 1;
    if (shouldPlay) {
      p.play();
    } else {
      p.pause();
    }
  });

  useEffect(() => {
    if (!player) return;
    const sub = player.addListener('statusChange', ({ status }) => {
      setPlayerStatus(status);
      if (status === 'readyToPlay') {
        setHasLoadedFrame(true);
      }
    });
    setPlayerStatus(player.status);
    if (player.status === 'readyToPlay') {
      setHasLoadedFrame(true);
    }
    return () => sub.remove();
  }, [player]);

  // Handle AppState changes (minimize and return to foreground) (#16)
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        if (shouldPlay && !userPausedRef.current) {
          try {
            player.muted = Boolean(isMuted);
            player.volume = isMuted ? 0 : 1;
            player.play();
            setIsPlaying(true);
          } catch {}
        } else {
          try {
            player.pause();
            player.muted = true;
            player.volume = 0;
          } catch {}
        }
      } else if (nextAppState.match(/inactive|background/)) {
        try {
          player.pause();
          player.muted = true;
          player.volume = 0;
        } catch {}
      }
    };

    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => sub.remove();
  }, [shouldPlay, isMuted, player]);

  // Auto-retry if video stream had a temporary error (e.g., Cloudflare encoding)
  useEffect(() => {
    if (playerStatus === 'error' && videoSource && shouldPlay && player) {
      const retryTimer = setTimeout(() => {
        try {
          player.replace(videoSource);
          if (shouldPlay) player.play();
        } catch {}
      }, 3500);
      return () => clearTimeout(retryTimer);
    }
  }, [playerStatus, videoSource, shouldPlay, player]);

  const prevShouldPlayRef = useRef<boolean>(false);

  useEffect(() => {
    if (!player) return;
    if (isPhoto) {
      player.pause();
      player.muted = true;
      player.volume = 0;
      return;
    }
    if (shouldPlay) {
      // #2: Reset playback to 00:00 whenever returning to an active feed clip
      if (!prevShouldPlayRef.current) {
        try {
          player.currentTime = 0;
        } catch {}
        setProgress(0);
        setCurrentSec(0);
        userPausedRef.current = false;
      }
      player.muted = Boolean(isMuted);
      player.volume = isMuted ? 0 : 1;
      if (!userPausedRef.current) {
        player.play();
        setIsPlaying(true);
      }
    } else {
      player.pause();
      player.muted = true;
      player.volume = 0;
      setIsPlaying(false);
    }
    prevShouldPlayRef.current = shouldPlay;
  }, [shouldPlay, player, isPhoto, isMuted]);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
      }
      try {
        player.pause();
        player.muted = true;
        player.volume = 0;
      } catch {}
    };
  }, [player]);

  // Track progress
  useEffect(() => {
    if (!isActive || video.kind === 'photo') return;
    const interval = setInterval(() => {
      if (isScrubbingRef.current) return;
      if (player.duration > 0) {
        setDurationSec(player.duration);
        setCurrentSec(player.currentTime);
        setProgress((player.currentTime / player.duration) * 100);
      }
    }, 200);
    return () => clearInterval(interval);
  }, [isActive, player, video.kind]);

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  // #15: Interactive scrubbable timeline seek bar
  const seekToX = (pageX: number) => {
    const ratio = Math.min(1, Math.max(0, pageX / WINDOW_WIDTH));
    const total = player.duration > 0 ? player.duration : durationSec;
    setProgress(ratio * 100);
    if (total > 0) {
      const target = ratio * total;
      setCurrentSec(target);
      try {
        player.currentTime = target;
      } catch {}
    }
  };

  const seekPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !isPhoto,
        onMoveShouldSetPanResponder: () => !isPhoto,
        onPanResponderGrant: (evt) => {
          isScrubbingRef.current = true;
          setIsScrubbing(true);
          seekToX(evt.nativeEvent.pageX);
          Haptics.selectionAsync().catch(() => {});
        },
        onPanResponderMove: (evt) => {
          seekToX(evt.nativeEvent.pageX);
        },
        onPanResponderRelease: (evt) => {
          seekToX(evt.nativeEvent.pageX);
          isScrubbingRef.current = false;
          setIsScrubbing(false);
        },
        onPanResponderTerminate: () => {
          isScrubbingRef.current = false;
          setIsScrubbing(false);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isPhoto, player, durationSec]
  );

  // #1: Reliable single tap to toggle play/pause, double tap to like
  const handlePressVideo = () => {
    const now = Date.now();
    const DOUBLE_PRESS_DELAY = 220;

    if (lastTapRef.current && now - lastTapRef.current < DOUBLE_PRESS_DELAY) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      guard(() => {
        if (!liked) {
          setLiked(true);
          setLikesCount((c) => c + 1);
          recordUserLike(video, true);
          api.toggleLike(video.id).catch(() => {});
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        triggerHeartBurst();
      });
    } else {
      lastTapRef.current = now;
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
      }
      singleTapTimerRef.current = setTimeout(() => {
        singleTapTimerRef.current = null;
        lastTapRef.current = 0;
        if (video.kind !== 'photo') {
          if (userPausedRef.current || !isPlaying) {
            userPausedRef.current = false;
            try {
              player.muted = Boolean(isMuted);
              player.volume = isMuted ? 0 : 1;
              player.play();
            } catch {}
            setIsPlaying(true);
          } else {
            userPausedRef.current = true;
            try {
              player.pause();
            } catch {}
            setIsPlaying(false);
          }
        }
      }, DOUBLE_PRESS_DELAY);
    }
  };

  const triggerHeartBurst = () => {
    setShowHeartBurst(true);
    heartScale.setValue(0);
    Animated.sequence([
      Animated.spring(heartScale, {
        toValue: 1.25,
        friction: 4,
        useNativeDriver: true,
      }),
      Animated.timing(heartScale, {
        toValue: 0,
        duration: 200,
        delay: 250,
        useNativeDriver: true,
      }),
    ]).start(() => setShowHeartBurst(false));
  };

  const toggleLike = () => {
    guard(() => {
      const nextLiked = !liked;
      setLiked(nextLiked);
      setLikesCount((c) => Math.max(0, nextLiked ? c + 1 : c - 1));
      recordUserLike(video, nextLiked);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      api.toggleLike(video.id).then((res) => {
        if (typeof res?.likesCount === 'number') {
          setLikesCount(res.likesCount);
        }
        if (typeof res?.liked === 'boolean') {
          setLiked(res.liked);
          recordUserLike(video, res.liked);
        }
      }).catch(() => {});
    });
  };

  const toggleSave = () => {
    guard(() => {
      const nextSaved = !saved;
      setSaved(nextSaved);
      setSavedCount((c) => Math.max(0, nextSaved ? c + 1 : c - 1));
      recordUserSave(video, nextSaved);
      toast(nextSaved ? 'Saved to collections' : 'Removed from collections');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      api.toggleBookmark(video.id).then((res) => {
        if (typeof res?.bookmarksCount === 'number') {
          setSavedCount(res.bookmarksCount);
        }
        if (typeof res?.bookmarked === 'boolean') {
          setSaved(res.bookmarked);
          recordUserSave(video, res.bookmarked);
        }
      }).catch(() => {});
    });
  };

  const toggleRepost = () => {
    guard(() => {
      const nextReposted = !reposted;
      setReposted(nextReposted);
      setRepostsCount((c) => Math.max(0, nextReposted ? c + 1 : c - 1));
      recordUserRepost(video, nextReposted);
      toast(nextReposted ? 'Reposted to your profile' : 'Repost removed');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      api.toggleRepost(video.id).then((res) => {
        if (typeof res?.sharesCount === 'number') {
          setRepostsCount(res.sharesCount);
        }
        if (typeof res?.reposted === 'boolean') {
          setReposted(res.reposted);
          recordUserRepost(video, res.reposted);
        }
      }).catch(() => {});
    });
  };

  const handleFollow = () => {
    guard(() => {
      const nextFollow = !following;
      setFollowing(nextFollow);
      api.toggleFollow(creator.id).catch(() => {});
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      toast(nextFollow ? `Following @${creator.username}` : `Unfollowed @${creator.username}`);
    });
  };

  const handleOpenCreator = () => {
    if (onCreator) {
      onCreator();
    } else {
      router.push(`/user/${creator.id}` as any);
    }
  };

  const effectiveCommentsCount = Math.max(commentsCount, parseCount(video.comments || 0));
  const effectiveLikesCount = Math.max(likesCount, parseCount(video.likes || 0));
  const effectiveSavedCount = Math.max(savedCount, parseCount(video.saves || 0));
  const effectiveRepostsCount = Math.max(repostsCount, parseCount(video.reposts || 0));

  const fitMode = isWide ? 'contain' : 'cover';

  return (
    <View style={[styles.container, itemHeight ? { height: itemHeight } : null]}>
      {/* Video / Poster Background (pointerEvents="none" so native VideoView never swallows taps) */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {isPhoto ? (
          <View
            style={{
              position: 'absolute',
              top: insets.top,
              left: 0,
              right: 0,
              bottom: bottomInset,
              backgroundColor: '#000000',
            }}
          >
            <Image
              source={resolveAsset(video.poster)}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
            />
          </View>
        ) : (
          <>
            {shouldLoadSource && playerStatus !== 'error' && (
              <VideoView
                player={player}
                style={StyleSheet.absoluteFill}
                contentFit={fitMode}
                nativeControls={false}
              />
            )}
            {/* Fallback poster while loading, dormant, or if stream error */}
            <Image
              source={resolveAsset(video.poster)}
              style={[
                StyleSheet.absoluteFill,
                { opacity: hasLoadedFrame && playerStatus !== 'error' ? 0 : 1 },
              ]}
              contentFit={fitMode}
            />
            {shouldLoadSource && playerStatus === 'error' && (
              <View style={styles.processingBadge}>
                <ActivityIndicator size="small" color="#ffffff" />
                <Text style={styles.processingText}>Processing video · Ready soon</Text>
              </View>
            )}
          </>
        )}

        {/* Filter Overlay */}
        {filterOverlayColor && (
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: filterOverlayColor }]}
            pointerEvents="none"
          />
        )}

        {/* Saved Text Overlays positioned at user's chosen x/y (#5) */}
        {Array.isArray(video.mediaEdit?.texts) &&
          video.mediaEdit.texts.map((layer: any, idx: number) => (
            <View
              key={layer.id || `txt-${idx}`}
              pointerEvents="none"
              style={{
                ...StyleSheet.absoluteFill,
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 8,
              }}
            >
              <View
                style={{
                  transform: [
                    { translateX: Number(layer.x) || 0 },
                    { translateY: Number(layer.y) || 0 },
                  ],
                }}
              >
                <Text
                  style={{
                    color: layer.color || '#ffffff',
                    fontSize: layer.size || 22,
                    fontWeight: '800',
                    textAlign: 'center',
                    backgroundColor:
                      layer.style === 'Highlight'
                        ? layer.color || '#ff3045'
                        : layer.bg || 'rgba(0,0,0,0.45)',
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 6,
                    overflow: 'hidden',
                  }}
                >
                  {layer.text}
                </Text>
              </View>
            </View>
          ))}
      </View>

      {/* Full-Screen Tap Target: tapping ANYWHERE on the screen pauses/resumes video */}
      <Pressable
        onPress={handlePressVideo}
        style={[StyleSheet.absoluteFill, { zIndex: 10 }]}
      >
        {/* Paused Icon Overlay */}
        {!isPhoto && !isPlaying && playerStatus !== 'error' && (
          <View style={styles.pausedOverlay} pointerEvents="none">
            <View style={styles.playIconCircle}>
              <Play size={36} color="#ffffff" fill="#ffffff" style={{ marginLeft: 4 }} />
            </View>
          </View>
        )}

        {/* Center Heart Burst */}
        {showHeartBurst && (
          <View style={styles.pausedOverlay} pointerEvents="none">
            <Animated.View style={{ transform: [{ scale: heartScale }] }}>
              <Heart size={96} color="#ff3045" fill="#ff3045" />
            </Animated.View>
          </View>
        )}
      </Pressable>

      {/* Dark Gradient Overlay for bottom readability positioned slightly above username */}
      <View style={styles.bottomGradient} pointerEvents="none">
        <Svg height="100%" width="100%">
          <Defs>
            <SvgLinearGradient id="feedBottomGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000000" stopOpacity="0" />
              <Stop offset="0.4" stopColor="#000000" stopOpacity="0.18" />
              <Stop offset="1" stopColor="#000000" stopOpacity="0.65" />
            </SvgLinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#feedBottomGrad)" />
        </Svg>
      </View>

      {/* Right Action Rail */}
      <View style={[styles.actionRail, bottomInset > 0 && { bottom: 20 + bottomInset }]}>
        {/* Creator Avatar with '+' follow badge */}
        <View style={styles.avatarWrap}>
          <Pressable onPress={handleOpenCreator} style={styles.avatarBorder}>
            <Avatar src={creator.avatar} size={46} />
          </Pressable>
          {!following && video.userId !== 'me' && (
            <Pressable onPress={handleFollow} style={styles.followBadge}>
              <Plus size={12} color="#ffffff" strokeWidth={3.5} />
            </Pressable>
          )}
        </View>

        {/* Like Button */}
        <Pressable onPress={toggleLike} style={styles.actionBtn}>
          <Heart
            size={28}
            color={liked ? '#ff3045' : '#ffffff'}
            fill={liked ? '#ff3045' : 'none'}
            strokeWidth={1.9}
          />
          <Text style={[styles.actionText, liked && { color: '#ff3045' }]}>
            {effectiveLikesCount > 0
              ? effectiveLikesCount >= 1000
                ? `${(effectiveLikesCount / 1000).toFixed(1)}K`
                : effectiveLikesCount.toString()
              : '0'}
          </Text>
        </Pressable>

        {/* Comments Button */}
        <Pressable
          onPress={() => {
            guard(() => {
              onComments();
            });
          }}
          style={styles.actionBtn}
        >
          <MessageCircle size={28} color="#ffffff" strokeWidth={1.9} />
          <Text style={styles.actionText}>
            {effectiveCommentsCount > 0
              ? effectiveCommentsCount >= 1000
                ? `${(effectiveCommentsCount / 1000).toFixed(1)}K`
                : effectiveCommentsCount.toString()
              : '0'}
          </Text>
        </Pressable>

        {/* Repost Button */}
        <Pressable onPress={toggleRepost} style={styles.actionBtn}>
          <Repeat2
            size={28}
            color={reposted ? '#ffd54a' : '#ffffff'}
            strokeWidth={1.9}
          />
          <Text style={[styles.actionText, reposted && { color: '#ffd54a' }]}>
            {effectiveRepostsCount}
          </Text>
        </Pressable>

        {/* Save/Bookmark Button */}
        <Pressable onPress={toggleSave} style={styles.actionBtn}>
          <Bookmark
            size={28}
            color={saved ? '#ffd54a' : '#ffffff'}
            fill={saved ? '#ffd54a' : 'none'}
            strokeWidth={1.9}
          />
          <Text style={[styles.actionText, saved && { color: '#ffd54a' }]}>
            {effectiveSavedCount}
          </Text>
        </Pressable>

        {/* Share Button */}
        <Pressable onPress={onShare} style={styles.actionBtn}>
          <Share2 size={26} color="#ffffff" strokeWidth={1.9} />
          <Text style={styles.actionText}>{t('feed.share')}</Text>
        </Pressable>

        {/* More Options */}
        <Pressable onPress={onMore} style={[styles.actionBtn, { marginTop: 2 }]}>
          <MoreHorizontal size={24} color="#ffffff" strokeWidth={2} />
        </Pressable>
      </View>

      {/* Bottom Metadata (Creator, Caption, Tags, Sound) */}
      <View style={[styles.bottomMeta, bottomInset > 0 && { bottom: 16 + bottomInset }]}>
        {/* Creator Username Row */}
        <Pressable onPress={handleOpenCreator} style={styles.creatorRow}>
          <Text style={styles.creatorUsername}>@{creator.username}</Text>
          {creator.verified && (
            <View style={styles.verifiedCheck}>
              <VerifiedBadge size={14} />
            </View>
          )}
        </Pressable>

        {/* Caption */}
        {prefs.captions !== false && Boolean(video.caption) && (
          <View>
            <Text
              style={[
                styles.caption,
                {
                  fontSize: Math.round(14 * textScale),
                  lineHeight: Math.round(19 * textScale),
                },
              ]}
              numberOfLines={3}
            >
              {showingTranslation && translatedCaption ? translatedCaption : video.caption}
            </Text>
            <Pressable
              onPress={handleToggleTranslateCaption}
              disabled={translatingCaption}
              hitSlop={8}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                marginTop: 4,
                alignSelf: 'flex-start',
              }}
            >
              <Languages size={12} color="rgba(255,255,255,0.85)" />
              <Text
                style={{
                  color: 'rgba(255,255,255,0.85)',
                  fontSize: 12,
                  fontWeight: '700',
                  textShadowColor: 'rgba(0,0,0,0.6)',
                  textShadowOffset: { width: 0, height: 1 },
                  textShadowRadius: 2,
                }}
              >
                {translatingCaption
                  ? t('translate.translating')
                  : showingTranslation
                  ? t('translate.seeOriginal')
                  : t('translate.seeTranslation')}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Hashtags */}
        {video.hashtags.length > 0 && (
          <View style={styles.hashtagRow}>
            {video.hashtags.map((tag) => (
              <Pressable
                key={tag}
                onPress={() => router.push(`/hashtag/${tag}` as any)}
              >
                <Text style={styles.hashtag}>#{tag}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* Music Sound Info */}
        <Pressable
          onPress={() => router.push(`/sound/${video.soundId}` as any)}
          style={styles.soundRow}
        >
          <Music size={13} color="#ffffff" strokeWidth={2.2} />
          <Text style={styles.soundText} numberOfLines={1}>
            {video.sound}
          </Text>
        </Pressable>
      </View>

      {/* Scrubbing Timestamp Pill (#15) */}
      {!isPhoto && isScrubbing && (
        <View style={[styles.scrubTimePill, bottomInset > 0 && { bottom: 42 + bottomInset }]} pointerEvents="none">
          <Text style={styles.scrubTimeText}>
            {formatTime(currentSec)} / {formatTime(durationSec)}
          </Text>
        </View>
      )}

      {/* Interactive Timeline Seek Bar (#15) */}
      {!isPhoto && (
        <View
          style={[styles.seekTouchArea, bottomInset > 0 && { bottom: bottomInset }]}
          {...seekPanResponder.panHandlers}
        >
          <View style={[styles.progressBarBackground, isScrubbing && styles.progressBarActive]}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${Math.min(100, Math.max(0, progress))}%` },
              ]}
            />
            <View
              style={[
                styles.seekThumb,
                isScrubbing && styles.seekThumbActive,
                { left: `${Math.min(98, Math.max(0, progress))}%` },
              ]}
            />
          </View>
        </View>
      )}

      {/* System Bottom Navigation Bar Scrim for full-screen routes (e.g. /video/[id]) */}
      {bottomInset > 0 && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: bottomInset,
            backgroundColor: '#000000',
            zIndex: 30,
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: WINDOW_WIDTH,
    height: '100%',
    backgroundColor: '#000000',
    overflow: 'hidden',
    position: 'relative',
  },
  pausedOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  playIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 125,
  },
  actionRail: {
    position: 'absolute',
    right: 12,
    bottom: 20,
    alignItems: 'center',
    gap: 16,
    zIndex: 20,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 6,
  },
  avatarBorder: {
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  followBadge: {
    position: 'absolute',
    bottom: -6,
    alignSelf: 'center',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#e51b2b',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#000000',
  },
  actionBtn: {
    alignItems: 'center',
    gap: 3,
  },
  actionText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  bottomMeta: {
    position: 'absolute',
    left: 14,
    right: 80,
    bottom: 16,
    zIndex: 20,
    gap: 5,
  },
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  creatorUsername: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  verifiedCheck: {
    marginLeft: 2,
  },
  caption: {
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 19,
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  hashtagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  hashtag: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  soundText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12,
    fontWeight: '500',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
    flex: 1,
  },
  seekTouchArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 26,
    justifyContent: 'flex-end',
    zIndex: 35,
  },
  progressBarBackground: {
    width: '100%',
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    position: 'relative',
    justifyContent: 'center',
  },
  progressBarActive: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#ff3045',
  },
  seekThumb: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ffffff',
    marginLeft: -4,
    top: -2.5,
  },
  seekThumbActive: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -7,
    top: -4,
  },
  scrubTimePill: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 42,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    zIndex: 40,
  },
  scrubTimeText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  processingBadge: {
    position: 'absolute',
    alignSelf: 'center',
    top: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    zIndex: 25,
  },
  processingText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
});
