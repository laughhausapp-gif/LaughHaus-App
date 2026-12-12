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
import { ArrowLeft, Bookmark, Play, Music, Film } from 'lucide-react-native';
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

export default function SoundScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight || 28 : 0
  );

  const [saved, setSaved] = useState(false);
  const [videosList, setVideosList] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [soundInfo, setSoundInfo] = useState<{
    id: string;
    title: string;
    author: string;
    cover?: string;
  }>({
    id: id || 'sound',
    title: 'Original Sound',
    author: 'LaughHaus Creator',
  });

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

          const matched = all.filter(
            (v: Video) =>
              v.soundId === id ||
              v.id === id ||
              (v.sound && v.sound.toLowerCase().includes(String(id).toLowerCase()))
          );

          const finalVideos = matched.length > 0 ? matched : all;
          setVideosList(finalVideos);
          finalVideos.forEach((v: Video) => {
            registerVideo(v);
            if (v.user) registerUser(v.user);
          });

          // Extract sound metadata from matched or first video
          const refVideo = matched[0] || all[0];
          if (refVideo) {
            setSoundInfo({
              id: id || refVideo.soundId || refVideo.id,
              title: refVideo.sound || refVideo.caption || 'Original Audio',
              author: refVideo.user?.name || refVideo.user?.username || 'LaughHaus Creator',
              cover: refVideo.poster,
            });
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id]);

  const toggleSave = () => {
    setSaved((prev) => {
      const next = !prev;
      toast(next ? 'Sound saved to favorites' : 'Sound removed from favorites');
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
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Sound</Text>
        <Pressable onPress={toggleSave} style={styles.backBtn} hitSlop={12}>
          <Bookmark
            size={22}
            color={saved ? colors.brand : colors.ink}
            fill={saved ? colors.brand : 'none'}
          />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Sound Info Card */}
        <View style={styles.soundHero}>
          <View style={styles.coverWrap}>
            {soundInfo.cover ? (
              <Image
                source={{ uri: api.resolveMediaUrl(soundInfo.cover) }}
                style={styles.coverImage}
                contentFit="cover"
              />
            ) : (
              <Music size={28} color="#ffffff" />
            )}
            <View style={styles.discHole} />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.soundTitle, { color: colors.ink }]} numberOfLines={2}>
              {soundInfo.title}
            </Text>
            <Text style={[styles.soundAuthor, { color: colors.muted }]} numberOfLines={1}>
              {soundInfo.author}
            </Text>
            <Text style={[styles.soundStats, { color: colors.muted }]}>
              {videosList.length} {videosList.length === 1 ? 'video' : 'videos'}
            </Text>
          </View>
        </View>

        {/* Use this Sound CTA */}
        <View style={styles.ctaWrap}>
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
              router.push({
                pathname: '/camera',
                params: {
                  soundId: soundInfo.id,
                  soundTitle: soundInfo.title,
                  soundAuthor: soundInfo.author,
                },
              } as any);
            }}
          >
            Use this sound
          </Button>
        </View>

        {/* Video Grid */}
        <View style={styles.gridHeader}>
          <Text style={[styles.gridTitle, { color: colors.ink }]}>Videos with this sound</Text>
        </View>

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
            <Text style={{ color: colors.ink, fontWeight: '700' }}>No videos for this sound</Text>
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
  soundHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
  },
  coverWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#1f1f23',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 8,
    borderColor: '#111111',
    overflow: 'hidden',
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  discHole: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#000000',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  soundTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  soundAuthor: {
    fontSize: 13,
    marginTop: 4,
  },
  soundStats: {
    fontSize: 12,
    marginTop: 4,
  },
  ctaWrap: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  gridHeader: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  gridTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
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
