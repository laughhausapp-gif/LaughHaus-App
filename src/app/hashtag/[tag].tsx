import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import { ArrowLeft, Hash, Bookmark, Play } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Button } from '../../components/ui/Button';
import { hashtags } from '../../data/discover';
import { videos } from '../../data/videos';
import { resolveAsset } from '../../data/assets';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_SIZE = (SCREEN_WIDTH - 4) / 3;

export default function HashtagScreen() {
  const { tag } = useLocalSearchParams<{ tag: string }>();
  const hashtagItem = hashtags.find((h) => h.tag.toLowerCase() === tag?.toLowerCase()) ?? {
    id: 'h1',
    tag: tag ?? 'Laughs',
    views: '12.4M',
    posts: '8.4K',
  };

  const { colors } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );
  const [following, setFollowing] = useState(false);

  const taggedVideos = videos.filter((v) =>
    v.hashtags.some((h) => h.toLowerCase() === tag?.toLowerCase())
  );
  const displayVideos = taggedVideos.length > 0 ? taggedVideos : videos;

  const toggleFollow = () => {
    setFollowing((prev) => {
      const next = !prev;
      toast(next ? `Following #${hashtagItem.tag}` : `Unfollowed #${hashtagItem.tag}`);
      return next;
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>#{hashtagItem.tag}</Text>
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
          <Text style={[styles.title, { color: colors.ink }]}>#{hashtagItem.tag}</Text>
          <Text style={[styles.stats, { color: colors.muted }]}>
            {hashtagItem.views} views · {hashtagItem.posts} videos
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
        <View style={styles.gridContainer}>
          {displayVideos.map((video) => (
            <Pressable
              key={video.id}
              onPress={() => router.push(`/video/${video.id}` as any)}
              style={styles.gridCard}
            >
              <Image
                source={resolveAsset(video.poster)}
                style={styles.gridImage}
                contentFit="cover"
              />
              <View style={styles.gridOverlay}>
                <Play size={11} color="#ffffff" fill="#ffffff" />
                <Text style={styles.gridViews}>{video.views}</Text>
              </View>
            </Pressable>
          ))}
        </View>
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
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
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
