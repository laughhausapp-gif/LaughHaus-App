import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  TextInput,
  Dimensions,
  Animated,
  StatusBar,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import { X, Heart, Send } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Avatar } from '../../components/ui/Avatar';
import { getUser } from '../../data/users';
import { videos } from '../../data/videos';
import { resolveAsset } from '../../data/assets';
import { useApp } from '../../contexts/AppContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const STORY_DURATION = 5000;

export default function StoryViewerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = getUser(id ?? 'u1');
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [storyIndex, setStoryIndex] = useState(0);
  const [replyText, setReplyText] = useState('');
  const [isPaused, setIsPaused] = useState(false);

  const stories = videos.slice(0, 3);
  const currentStory = stories[storyIndex] ?? stories[0];

  const progressAnim = useRef(new Animated.Value(0)).current;

  const handleNext = () => {
    if (storyIndex < stories.length - 1) {
      setStoryIndex((prev) => prev + 1);
    } else {
      router.back();
    }
  };

  const handlePrev = () => {
    if (storyIndex > 0) {
      setStoryIndex((prev) => prev - 1);
    }
  };

  useEffect(() => {
    progressAnim.setValue(0);
    if (isPaused) return;

    const anim = Animated.timing(progressAnim, {
      toValue: 1,
      duration: STORY_DURATION,
      useNativeDriver: false,
    });

    anim.start(({ finished }) => {
      if (finished) {
        handleNext();
      }
    });

    return () => anim.stop();
  }, [storyIndex, isPaused]);

  const handleSendReply = () => {
    if (!replyText.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toast(`Reply sent to @${user.username}`);
    setReplyText('');
  };

  const handleSendHeart = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    toast(`Reacted to @${user.username}'s story`);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />

      {/* Story Media Background */}
      <Image
        source={resolveAsset(currentStory.poster)}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />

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
        {/* Progress Bars */}
        <View style={styles.barsRow}>
          {stories.map((s, idx) => {
            let widthInterpolation: any = '0%';
            if (idx < storyIndex) widthInterpolation = '100%';
            else if (idx === storyIndex) {
              widthInterpolation = progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              });
            }

            return (
              <View key={s.id} style={styles.barTrack}>
                <Animated.View style={[styles.barFill, { width: widthInterpolation }]} />
              </View>
            );
          })}
        </View>

        {/* User Info Header */}
        <View style={styles.userInfoRow}>
          <Avatar src={user.avatar} size={36} ring="story" />
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user.name}</Text>
            <Text style={styles.userTime}>3h ago</Text>
          </View>
          <Pressable onPress={() => router.back()} style={styles.closeBtn} hitSlop={12}>
            <X size={24} color="#ffffff" />
          </Pressable>
        </View>

        {/* Bottom Reply Bar */}
        <View style={styles.bottomBar}>
          <TextInput
            placeholder={`Reply to ${user.username}...`}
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
