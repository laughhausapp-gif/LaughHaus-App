import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Search, Flame, Play, ChevronRight, Hash } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Avatar, VerifiedBadge } from '../../components/ui/Avatar';
import { categories, hashtags, sounds } from '../../data/discover';
import { resolveAsset } from '../../data/assets';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';

import { api } from '../../services/api/client';

export default function DiscoverScreen() {
  const { colors } = useTheme();
  const { t } = usePreferences();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );
  const [selectedCategory, setSelectedCategory] = useState('Trending');
  const [feedVideos, setFeedVideos] = useState<any[]>([]);
  const [creators, setCreators] = useState<any[]>([]);

  React.useEffect(() => {
    api.getFeed('for_you', 1, 10)
      .then((res) => {
        if (res?.data && res.data.length > 0) {
          const valid = res.data.filter(
            (v: any) =>
              v.playbackUrl &&
              !v.playbackUrl.includes('/uploads/') &&
              v.id !== 'v1' &&
              v.id !== 'v2' &&
              v.id !== 'v3' &&
              v.user?.username !== 'amarabell' &&
              v.user?.username !== 'marcus_comedy'
          );
          setFeedVideos(valid);
        }
      })
      .catch(() => {});

    api.searchUsers('')
      .then((users) => {
        if (users && users.length > 0) {
          const validUsers = users.filter(
            (u: any) =>
              u.id !== 'u1' &&
              u.id !== 'u2' &&
              u.id !== 'u3' &&
              u.username !== 'amarabell' &&
              u.username !== 'marcus_comedy' &&
              u.username !== 'elena_dance'
          );
          setCreators(validUsers);
        }
      })
      .catch(() => {});
  }, []);

  const featured = feedVideos[0];
  const featuredCreator = featured?.user;
  const trendingCreators = creators.length > 0
    ? creators
    : Array.from(
        new Map(
          feedVideos
            .filter((v) => v.user)
            .map((v) => [v.user.id, v.user])
        ).values()
      );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Header & Search */}
      <View style={[styles.header, { backgroundColor: colors.bg, paddingTop: topPadding + 6 }]}>
        <Text style={[styles.title, { color: colors.ink }]}>{t('nav.discover') || 'Discover'}</Text>
        <Pressable
          onPress={() => router.push('/search' as any)}
          style={[styles.searchBar, { backgroundColor: colors.surface2 }]}
        >
          <Search size={18} color={colors.muted} />
          <Text style={[styles.searchPlaceholder, { color: colors.muted }]}>
            Search creators, hashtags, sounds...
          </Text>
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Category Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {categories.map((cat) => {
            const isSelected = cat === selectedCategory;
            return (
              <Pressable
                key={cat}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  setSelectedCategory(cat);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected ? colors.ink : colors.surface2,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: isSelected ? colors.bg : colors.ink },
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Featured Banner Hero */}
        {featured ? (
          <View style={styles.featuredContainer}>
            <Pressable
              onPress={() => router.push(`/video/${featured.id}` as any)}
              style={styles.featuredCard}
            >
              <Image
                source={resolveAsset(featured.poster || featured.thumbnailUrl)}
                style={styles.featuredImage}
                contentFit="cover"
              />
              {/* Trending Badge */}
              <View style={[styles.trendingBadge, { backgroundColor: colors.brand }]}>
                <Flame size={12} color="#ffffff" />
                <Text style={styles.trendingText}>#1 Trending</Text>
              </View>

              {/* Gradient / Caption Info */}
              <View style={styles.featuredOverlay}>
                <Text style={styles.featuredCaption} numberOfLines={2}>
                  {featured.caption || 'Featured on LaughHaus'}
                </Text>
                <View style={styles.featuredMeta}>
                  <Text style={styles.featuredAuthor}>@{featuredCreator?.username || 'creator'}</Text>
                  <View style={styles.featuredViews}>
                    <Play size={10} color="#ffffff" fill="#ffffff" />
                    <Text style={styles.featuredViewsText}>{featured.views || '0'} views</Text>
                  </View>
                </View>
              </View>
            </Pressable>
          </View>
        ) : null}

        {/* Trending Creators */}
        {trendingCreators.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.ink }]}>Trending Creators</Text>
              <Pressable
                onPress={() => router.push('/search' as any)}
                style={styles.seeAllBtn}
              >
                <Text style={[styles.seeAllText, { color: colors.muted }]}>See all</Text>
                <ChevronRight size={14} color={colors.muted} />
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.creatorsScroll}
            >
              {trendingCreators.map((u: any) => (
                <Pressable
                  key={u.id}
                  onPress={() => router.push(`/user/${u.id}` as any)}
                  style={[styles.creatorCard, { backgroundColor: colors.surface }]}
                >
                  <Avatar src={u.avatar} size={54} ring="story" />
                  <View style={styles.creatorMeta}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={[styles.creatorCardName, { color: colors.ink }]} numberOfLines={1}>
                        {u.name || u.username}
                      </Text>
                      {u.verified && <VerifiedBadge size={12} />}
                    </View>
                    <Text style={[styles.creatorCardUser, { color: colors.muted }]} numberOfLines={1}>
                      @{u.username}
                    </Text>
                    <Text style={[styles.creatorCardFollowers, { color: colors.brand }]}>
                      {u.followersCount ?? 0} followers
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </>
        )}

        {/* Trending Hashtags */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>Popular Hashtags</Text>
        </View>
        <View style={styles.hashtagsList}>
          {hashtags.slice(0, 4).map((h) => (
            <Pressable
              key={h.id}
              onPress={() => router.push(`/hashtag/${h.tag}` as any)}
              style={[styles.hashtagRow, { borderBottomColor: colors.line }]}
            >
              <View style={[styles.hashtagIcon, { backgroundColor: colors.surface2 }]}>
                <Hash size={18} color={colors.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.hashtagName, { color: colors.ink }]}>#{h.tag}</Text>
                <Text style={[styles.hashtagViews, { color: colors.muted }]}>
                  {h.views} views · {h.posts} posts
                </Text>
              </View>
              <ChevronRight size={16} color={colors.muted} />
            </Pressable>
          ))}
        </View>

        {/* Trending Sounds */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>Trending Sounds</Text>
        </View>
        <View style={styles.soundsList}>
          {sounds.slice(0, 3).map((s) => (
            <Pressable
              key={s.id}
              onPress={() => router.push(`/sound/${s.id}` as any)}
              style={[styles.soundRow, { backgroundColor: colors.surface }]}
            >
              <View style={styles.soundCoverWrap}>
                <Image
                  source={resolveAsset(s.cover)}
                  style={styles.soundCover}
                  contentFit="cover"
                />
                <View style={styles.soundPlayIcon}>
                  <Play size={10} color="#ffffff" fill="#ffffff" />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.soundTitle, { color: colors.ink }]} numberOfLines={1}>
                  {s.title}
                </Text>
                <Text style={[styles.soundAuthor, { color: colors.muted }]} numberOfLines={1}>
                  {s.author} · {s.videos} videos
                </Text>
              </View>
              <Text style={[styles.soundDuration, { color: colors.muted }]}>{s.duration}</Text>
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
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 14,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchPlaceholder: {
    fontSize: 13,
  },
  categoryScroll: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  featuredContainer: {
    paddingHorizontal: 16,
    marginTop: 8,
  },
  featuredCard: {
    height: 220,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#000000',
  },
  featuredImage: {
    width: '100%',
    height: '100%',
    opacity: 0.85,
  },
  trendingBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  trendingText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  featuredOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  featuredCaption: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  featuredMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  featuredAuthor: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
    fontWeight: '600',
  },
  featuredViews: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  featuredViewsText: {
    color: '#ffffff',
    fontSize: 11,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '600',
  },
  creatorsScroll: {
    paddingHorizontal: 16,
    gap: 12,
  },
  creatorCard: {
    width: 120,
    padding: 12,
    borderRadius: 16,
    alignItems: 'center',
    gap: 8,
  },
  creatorMeta: {
    alignItems: 'center',
    width: '100%',
  },
  creatorCardName: {
    fontSize: 13,
    fontWeight: '700',
  },
  creatorCardUser: {
    fontSize: 11,
    marginTop: 1,
  },
  creatorCardFollowers: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
  },
  hashtagsList: {
    paddingHorizontal: 16,
  },
  hashtagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hashtagIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hashtagName: {
    fontSize: 15,
    fontWeight: '700',
  },
  hashtagViews: {
    fontSize: 12,
    marginTop: 2,
  },
  soundsList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
  },
  soundCoverWrap: {
    width: 42,
    height: 42,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  soundCover: {
    width: '100%',
    height: '100%',
  },
  soundPlayIcon: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  soundAuthor: {
    fontSize: 12,
    marginTop: 2,
  },
  soundDuration: {
    fontSize: 12,
  },
});
