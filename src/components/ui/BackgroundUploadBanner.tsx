import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  Platform,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  Check,
  RefreshCw,
  X,
  Video as VideoIcon,
  Image as ImageIcon,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useUpload } from '../../contexts/UploadContext';
import { useApp } from '../../contexts/AppContext';

export function BackgroundUploadBanner() {
  const { activeTask, retryUpload, dismissTask } = useUpload();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(-120)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  // Entrance and exit animation
  useEffect(() => {
    if (activeTask) {
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 6,
        speed: 14,
      }).start();
    } else {
      Animated.timing(translateY, {
        toValue: -120,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [activeTask, translateY]);

  // Smooth progress bar animation
  useEffect(() => {
    if (activeTask) {
      Animated.timing(progressAnim, {
        toValue: Math.max(5, Math.min(100, activeTask.progress)),
        duration: 220,
        useNativeDriver: false,
      }).start();
    }
  }, [activeTask, progressAnim]);

  if (!activeTask) return null;

  const isCompleted = activeTask.status === 'completed';
  const isFailed = activeTask.status === 'failed';
  const isVideo = activeTask.media.kind === 'video';

  const handleBannerPress = () => {
    if (isCompleted) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      router.push('/(tabs)/profile');
    } else if (isFailed) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      retryUpload(activeTask.id);
    } else {
      toast('Your video is uploading in the background. Feel free to explore!');
    }
  };

  const destinationTitle =
    activeTask.destination === 'story'
      ? 'Story'
      : activeTask.destination === 'both'
      ? 'Feed & Story'
      : 'Feed';

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          top: topPadding + 6,
          transform: [{ translateY }],
        },
      ]}
    >
      <Pressable
        onPress={handleBannerPress}
        style={({ pressed }) => [
          styles.container,
          isCompleted && styles.containerCompleted,
          isFailed && styles.containerFailed,
          pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] },
        ]}
      >
        {/* Thumbnail Preview */}
        <View style={styles.thumbWrapper}>
          {activeTask.media.src ? (
            <Image
              source={{ uri: activeTask.media.src }}
              style={styles.thumbnail}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View style={styles.thumbnailPlaceholder}>
              {isVideo ? (
                <VideoIcon size={16} color="#A1A1AA" />
              ) : (
                <ImageIcon size={16} color="#A1A1AA" />
              )}
            </View>
          )}
          <View style={styles.badgeIndicator}>
            {isVideo ? (
              <VideoIcon size={9} color="#FFFFFF" />
            ) : (
              <ImageIcon size={9} color="#FFFFFF" />
            )}
          </View>
        </View>

        {/* Center Content */}
        <View style={styles.content}>
          <View style={styles.titleRow}>
            <Text style={styles.mainTitle} numberOfLines={1}>
              {isCompleted
                ? 'Post published!'
                : isFailed
                ? 'Upload failed'
                : `Posting to ${destinationTitle}`}
            </Text>
            {!isCompleted && !isFailed && (
              <Text style={styles.progressPercent}>{activeTask.progress}%</Text>
            )}
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBarTrack}>
            <Animated.View
              style={[
                styles.progressBarFill,
                {
                  width: progressAnim.interpolate({
                    inputRange: [0, 100],
                    outputRange: ['0%', '100%'],
                  }),
                  backgroundColor: isCompleted
                    ? '#10B981'
                    : isFailed
                    ? '#EF4444'
                    : '#FF2D55',
                },
              ]}
            />
          </View>

          {/* Status Subtitle */}
          <Text
            style={[
              styles.subtitle,
              isCompleted && { color: '#34D399' },
              isFailed && { color: '#F87171' },
            ]}
            numberOfLines={1}
          >
            {isCompleted
              ? 'Tap to view on profile'
              : isFailed
              ? activeTask.error || 'Tap to retry'
              : activeTask.statusText || 'Uploading in background...'}
          </Text>
        </View>

        {/* Right Action / Status Badge */}
        <View style={styles.rightAction}>
          {isCompleted ? (
            <View style={styles.successIconBadge}>
              <Check size={14} color="#FFFFFF" strokeWidth={3} />
            </View>
          ) : isFailed ? (
            <View style={styles.failedActionsRow}>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                  retryUpload(activeTask.id);
                }}
                hitSlop={8}
                style={styles.retryBtn}
              >
                <RefreshCw size={12} color="#FFFFFF" />
                <Text style={styles.retryBtnText}>Retry</Text>
              </Pressable>
              <Pressable
                onPress={() => dismissTask(activeTask.id)}
                hitSlop={8}
                style={styles.closeBtn}
              >
                <X size={14} color="#A1A1AA" />
              </Pressable>
            </View>
          ) : (
            <ActivityIndicator size="small" color="#FF2D55" />
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 99999,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(20, 20, 26, 0.94)',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 12,
  },
  containerCompleted: {
    borderColor: 'rgba(16, 185, 129, 0.45)',
    backgroundColor: 'rgba(14, 28, 22, 0.96)',
  },
  containerFailed: {
    borderColor: 'rgba(239, 68, 68, 0.45)',
    backgroundColor: 'rgba(32, 16, 18, 0.96)',
  },
  thumbWrapper: {
    width: 42,
    height: 42,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#27272A',
    position: 'relative',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  thumbnailPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E1E24',
  },
  badgeIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    borderRadius: 4,
    padding: 2,
  },
  content: {
    flex: 1,
    marginHorizontal: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  mainTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    marginRight: 6,
  },
  progressPercent: {
    color: '#D4D4D8',
    fontSize: 11,
    fontWeight: '700',
  },
  progressBarTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  subtitle: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '500',
  },
  rightAction: {
    marginLeft: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  failedActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
});
