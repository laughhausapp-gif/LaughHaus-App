import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Dimensions,
  Platform,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import { ArrowLeft, Hash, Bookmark, Play, Film } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Button } from '../../components/ui/Button';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api/client';
import { formatBackendVideo, registerVideo } from '../../data/videos';
import { registerUser } from '../../data/users';
import { Video } from '../../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_SIZE = (SCREEN_WIDTH - 4) / 3;

export default function HashtagScreen() {
  const { tag } = useLocalSearchParams<{ tag: string }>();
  const cleanTag = (tag ?? 'comedy').replace(/^#/, '');

  const { colors } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight || 28 : 0
  );
  const [following, setFollowing] = useState(false);
  const [videosList, setVideosList] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    api
      .getFeed('for_you', 1, 50)
      .then((res) => {
        if (!isMounted) return;
        if (res?.data && Array.isArray(res.data)) {
          const all = res.data
            .filter((v: any) => v && v.id && v.id !== 'v1' && v.id !== 'v2' && v.id !== 'v3')
            .map(formatBackendVideo);

          const matched = all.filter((v: Video) => {
            const hasInTags = v.hashtags?.some(
              (h) => h.replace(/^#/, '').toLowerCase() === cleanTag.toLowerCase()
            );
            const hasInCaption = v.caption?.toLowerCase().includes(`#${cleanTag.toLowerCase()}`);
            return hasInTags || hasInCaption;
          });

          const finalVideos = matched.length > 0 ? matched : all;
          setVideosList(finalVideos);
          finalVideos.forEach((v: Video) => {
            registerVideo(v);
            if (v.user) registerUser(v.user);
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [cleanTag]);

  const toggleFollow = () => {
    setFollowing((prev) => {
      const next = !prev;
      toast(next ? `Following #${cleanTag}` : `Unfollowed #${cleanTag}`);
      return next;
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const handleVideoPress = (video: Video) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    registerVideo(video);
    if (video.user) registerUser(video.user);
    router.push(`/video/${video.id}` as any);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>#{cleanTag}</Text>
        <Pressable onPress={toggleFollow} style={styles.backBtn} hitSlop={12}>
          <Bookmark
            size={22}
            color={following ? colors.brand : colors.ink}
            fill={following ? colors.brand : 'none'}
          />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Hashtag Info */}
        <View style={styles.hero}>
          <View style={[styles.hashIconWrap, { backgroundColor: colors.surface2 }]}>
            <Hash size={36} color={colors.brand} />
          </View>
          <Text style={[styles.title, { color: colors.ink }]}>#{cleanTag}</Text>
          <Text style={[styles.stats, { color: colors.muted }]}>
            {videosList.length} {videosList.length === 1 ? 'video' : 'videos'}
          </Text>
          <View style={{ width: 140, marginTop: 14 }}>
            <Button
              variant={following ? 'secondary' : 'primary'}
              size="sm"
              fullWidth
              onPress={toggleFollow}
            >
              {following ? 'Saved' : 'Add to Favorites'}
            </Button>
          </View>
        </View>

        {/* Video Grid */}
        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="small" color={colors.brand} />
          </View>
        ) : videosList.length > 0 ? (
          <View style={styles.gridContainer}>
            {videosList.map((video) => (
              <Pressable
                key={video.id}
                onPress={() => handleVideoPress(video)}
                style={styles.gridCard}
              >
                <Image
                  source={{ uri: api.resolveMediaUrl(video.poster || video.videoUri) }}
                  style={styles.gridImage}
                  contentFit="cover"
                  transition={150}
                />
                <View style={styles.gridOverlay}>
                  <Play size={11} color="#ffffff" fill="#ffffff" />
                  <Text style={styles.gridViews}>{video.views || video.likes || '0'}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={{ alignItems: 'center', paddingVertical: 40, gap: 8 }}>
            <Film size={36} color={colors.muted} />
            <Text style={{ color: colors.ink, fontWeight: '700' }}>No videos for this tag</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  hero: {
    alignItems: 'center',
    padding: 24,
  },
  hashIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
  },
  stats: {
    fontSize: 13,
    marginTop: 4,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
    paddingTop: 10,
  },
  gridCard: {
    width: GRID_ITEM_SIZE,
    height: GRID_ITEM_SIZE * 1.35,
    backgroundColor: '#1f1f23',
    position: 'relative',
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridOverlay: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  gridViews: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
  },
});
