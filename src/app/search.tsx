import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  Platform,
  StatusBar,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  Search as SearchIcon,
  X,
  ArrowLeft,
  Play,
  Hash,
  Music,
  User as UserIcon,
  Film,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Avatar, VerifiedBadge } from '../components/ui/Avatar';
import { useTheme } from '../contexts/ThemeContext';
import { formatBackendUser } from '../contexts/AppContext';
import { api } from '../services/api/client';
import { formatBackendVideo, registerVideo } from '../data/videos';
import { registerUser } from '../data/users';
import { Video, User } from '../types';

type SearchTab = 'Top' | 'Users' | 'Videos' | 'Sounds' | 'Hashtags';
const TABS: SearchTab[] = ['Top', 'Users', 'Videos', 'Sounds', 'Hashtags'];

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const VIDEO_CARD_WIDTH = (SCREEN_WIDTH - 24) / 2;

export default function SearchScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight || 28 : 0
  );

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('Top');
  const [loading, setLoading] = useState(false);
  const [realVideos, setRealVideos] = useState<Video[]>([]);
  const [realUsers, setRealUsers] = useState<User[]>([]);

  // 1. Load real live videos from LaughHaus production backend on mount
  useEffect(() => {
    let isMounted = true;
    api
      .getFeed('for_you', 1, 50)
      .then((res) => {
        if (!isMounted) return;
        if (res?.data && Array.isArray(res.data)) {
          const valid = res.data
            .filter(
              (v: any) =>
                v &&
                v.id &&
                v.id !== 'v1' &&
                v.id !== 'v2' &&
                v.id !== 'v3' &&
                v.user?.username !== 'amarabell' &&
                v.user?.username !== 'marcus_comedy'
            )
            .map(formatBackendVideo);

          setRealVideos(valid);
          valid.forEach((v: Video) => {
            registerVideo(v);
            if (v.user) registerUser(v.user);
          });
        }
      })
      .catch((err) => {
        console.warn('Failed to load feed videos in search:', err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Fetch real users on mount and whenever search query changes (debounced)
  useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .searchUsers(query.trim())
        .then((usersData) => {
          if (!isMounted) return;
          if (Array.isArray(usersData)) {
            const valid = usersData
              .filter(
                (u: any) =>
                  u &&
                  u.id &&
                  u.id !== 'u1' &&
                  u.id !== 'u2' &&
                  u.id !== 'u3' &&
                  u.username !== 'amarabell' &&
                  u.username !== 'marcus_comedy' &&
                  u.username !== 'elena_dance'
              )
              .map(formatBackendUser);

            setRealUsers(valid);
            valid.forEach((u: User) => registerUser(u));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (isMounted) setLoading(false);
        });
    }, 200);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [query]);

  // 3. Filter real videos by search query
  const filteredVideos = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return realVideos;
    return realVideos.filter((v) => {
      const captionMatch = v.caption?.toLowerCase().includes(q);
      const tagMatch = v.hashtags?.some((h) => h.toLowerCase().includes(q));
      const soundMatch = v.sound?.toLowerCase().includes(q);
      const userMatch =
        v.user?.name?.toLowerCase().includes(q) ||
        v.user?.username?.toLowerCase().includes(q);
      return captionMatch || tagMatch || soundMatch || userMatch;
    });
  }, [query, realVideos]);

  // 4. Filter real users by search query
  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      if (realUsers.length > 0) return realUsers;
      // Derive creators from loaded real videos if search query is empty
      const creatorsMap = new Map<string, User>();
      realVideos.forEach((v) => {
        if (v.user?.id) creatorsMap.set(v.user.id, v.user);
      });
      return Array.from(creatorsMap.values());
    }
    return realUsers.filter((u) => {
      return (
        u.name?.toLowerCase().includes(q) ||
        u.username?.toLowerCase().includes(q)
      );
    });
  }, [query, realUsers, realVideos]);

  // 5. Derive real hashtags dynamically from live videos
  const derivedHashtags = useMemo(() => {
    const tagCountMap = new Map<string, number>();
    realVideos.forEach((v) => {
      // Tags from array
      if (Array.isArray(v.hashtags)) {
        v.hashtags.forEach((t) => {
          const clean = t.replace(/^#/, '').trim().toLowerCase();
          if (clean) tagCountMap.set(clean, (tagCountMap.get(clean) || 0) + 1);
        });
      }
      // Tags in caption
      const matches = v.caption?.match(/#([a-zA-Z0-9_]+)/g);
      if (matches) {
        matches.forEach((m) => {
          const clean = m.replace(/^#/, '').trim().toLowerCase();
          if (clean) tagCountMap.set(clean, (tagCountMap.get(clean) || 0) + 1);
        });
      }
    });

    const list = Array.from(tagCountMap.entries()).map(([tag, count]) => ({
      id: `tag-${tag}`,
      tag,
      posts: `${count} ${count === 1 ? 'video' : 'videos'}`,
    }));

    const q = query.trim().toLowerCase().replace(/^#/, '');
    if (!q) return list;
    return list.filter((h) => h.tag.includes(q));
  }, [query, realVideos]);

  // 6. Derive real sounds dynamically from live videos
  const derivedSounds = useMemo(() => {
    const soundMap = new Map<string, { id: string; title: string; author: string; count: number; cover?: string }>();
    realVideos.forEach((v) => {
      const soundKey = v.soundTitle || v.sound || 'Original Audio';
      const author = v.soundAuthor || v.user?.name || 'LaughHaus Creator';
      const existing = soundMap.get(soundKey);
      if (existing) {
        existing.count += 1;
      } else {
        soundMap.set(soundKey, {
          id: v.soundId || v.id,
          title: soundKey,
          author,
          count: 1,
          cover: v.poster,
        });
      }
    });

    const list = Array.from(soundMap.values()).map((s) => ({
      id: s.id,
      title: s.title,
      author: s.author,
      duration: `${s.count} ${s.count === 1 ? 'post' : 'posts'}`,
      cover: s.cover,
    }));

    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) => s.title.toLowerCase().includes(q) || s.author.toLowerCase().includes(q)
    );
  }, [query, realVideos]);

  // Handlers with safe state registration before navigation
  const handleVideoPress = useCallback((video: Video) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    registerVideo(video);
    if (video.user) registerUser(video.user);
    router.push(`/video/${video.id}` as any);
  }, []);

  const handleUserPress = useCallback((user: User) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    registerUser(user);
    router.push(`/user/${user.id}` as any);
  }, []);

  const handleHashtagPress = useCallback((tag: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const cleanTag = tag.replace(/^#/, '');
    router.push(`/hashtag/${encodeURIComponent(cleanTag)}` as any);
  }, []);

  const handleSoundPress = useCallback((sound: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push(`/sound/${encodeURIComponent(sound.id)}` as any);
  }, []);

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.bg }]}
      edges={['left', 'right']}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Search Header */}
      <View style={[styles.header, { backgroundColor: colors.bg, paddingTop: topPadding + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>

        <View style={[styles.inputWrap, { backgroundColor: colors.surface2 }]}>
          <SearchIcon size={18} color={colors.muted} />
          <TextInput
            placeholder="Search creators, hashtags, sounds..."
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            autoFocus={false}
            returnKeyType="search"
            style={[styles.input, { color: colors.ink }]}
          />
          {loading ? (
            <ActivityIndicator size="small" color={colors.brand} />
          ) : query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={16} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Tabs */}
      <View style={[styles.tabBar, { borderBottomColor: colors.line }]}>
        {TABS.map((tab) => {
          const isSelected = tab === activeTab;
          return (
            <Pressable
              key={tab}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setActiveTab(tab);
              }}
              style={[
                styles.tabBtn,
                isSelected && [styles.tabBtnActive, { borderBottomColor: colors.brand }],
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: isSelected ? colors.ink : colors.muted },
                  isSelected && { fontWeight: '700' },
                ]}
              >
                {tab}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Tab Results: Each tab has a distinct key to eliminate FlatList numColumns mismatch crashes */}
      {activeTab === 'Top' && (
        <FlatList
          key="search-tab-top"
          data={filteredUsers.slice(0, 4)}
          keyExtractor={(item) => `top-user-${item.id}`}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleUserPress(item)}
              style={[styles.userRow, { borderBottomColor: colors.line }]}
            >
              <Avatar src={item.avatar} size={46} ring="story" />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={[styles.userName, { color: colors.ink }]}>{item.name}</Text>
                  {item.verified && <VerifiedBadge size={13} />}
                </View>
                <Text style={[styles.userHandle, { color: colors.muted }]}>@{item.username}</Text>
                <Text style={[styles.userStats, { color: colors.muted }]}>
                  {item.followers || '0'} followers
                </Text>
              </View>
            </Pressable>
          )}
          ListHeaderComponent={
            filteredUsers.length > 0 ? (
              <Text style={[styles.sectionTitle, { color: colors.ink }]}>Creators</Text>
            ) : null
          }
          ListFooterComponent={
            filteredVideos.length > 0 ? (
              <View style={{ marginTop: 16 }}>
                <Text style={[styles.sectionTitle, { color: colors.ink }]}>Videos</Text>
                <View style={styles.topGridWrap}>
                  {filteredVideos.slice(0, 10).map((video) => (
                    <Pressable
                      key={`top-vid-${video.id}`}
                      onPress={() => handleVideoPress(video)}
                      style={styles.videoCard}
                    >
                      <Image
                        source={{ uri: api.resolveMediaUrl(video.poster || video.videoUri) }}
                        style={styles.videoPoster}
                        contentFit="cover"
                        transition={150}
                      />
                      <View style={styles.videoOverlay}>
                        <Text style={styles.videoCaption} numberOfLines={2}>
                          {video.caption || video.sound || 'LaughHaus Video'}
                        </Text>
                        <View style={styles.videoFooter}>
                          <Text style={styles.videoAuthor} numberOfLines={1}>
                            @{video.user?.username || 'creator'}
                          </Text>
                          <View style={styles.viewsPill}>
                            <Play size={10} color="#ffffff" fill="#ffffff" />
                            <Text style={styles.viewsCount}>
                              {video.views || video.likes || '0'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : filteredUsers.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Film size={40} color={colors.muted} />
                <Text style={[styles.emptyTitle, { color: colors.ink }]}>No results found</Text>
                <Text style={[styles.emptySub, { color: colors.muted }]}>
                  Try searching for another creator or comedy keyword.
                </Text>
              </View>
            ) : null
          }
        />
      )}

      {activeTab === 'Users' && (
        <FlatList
          key="search-tab-users"
          data={filteredUsers}
          keyExtractor={(item) => `users-tab-${item.id}`}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleUserPress(item)}
              style={[styles.userRow, { borderBottomColor: colors.line }]}
            >
              <Avatar src={item.avatar} size={46} ring="story" />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={[styles.userName, { color: colors.ink }]}>{item.name}</Text>
                  {item.verified && <VerifiedBadge size={13} />}
                </View>
                <Text style={[styles.userHandle, { color: colors.muted }]}>@{item.username}</Text>
                <Text style={[styles.userStats, { color: colors.muted }]}>
                  {item.followers || '0'} followers
                </Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <UserIcon size={40} color={colors.muted} />
              <Text style={[styles.emptyTitle, { color: colors.ink }]}>No creators found</Text>
              <Text style={[styles.emptySub, { color: colors.muted }]}>
                {query ? `No creators match "${query}"` : 'No creators found yet.'}
              </Text>
            </View>
          }
        />
      )}

      {activeTab === 'Videos' && (
        <FlatList
          key="search-tab-videos-2col"
          data={filteredVideos}
          keyExtractor={(item) => `vid-tab-${item.id}`}
          numColumns={2}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.gridContent}
          renderItem={({ item }) => (
            <Pressable onPress={() => handleVideoPress(item)} style={styles.videoCard}>
              <Image
                source={{ uri: api.resolveMediaUrl(item.poster || item.videoUri) }}
                style={styles.videoPoster}
                contentFit="cover"
                transition={150}
              />
              <View style={styles.videoOverlay}>
                <Text style={styles.videoCaption} numberOfLines={2}>
                  {item.caption || item.sound || 'LaughHaus Video'}
                </Text>
                <View style={styles.videoFooter}>
                  <Text style={styles.videoAuthor} numberOfLines={1}>
                    @{item.user?.username || 'creator'}
                  </Text>
                  <View style={styles.viewsPill}>
                    <Play size={10} color="#ffffff" fill="#ffffff" />
                    <Text style={styles.viewsCount}>{item.views || item.likes || '0'}</Text>
                  </View>
                </View>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Film size={40} color={colors.muted} />
              <Text style={[styles.emptyTitle, { color: colors.ink }]}>No videos found</Text>
              <Text style={[styles.emptySub, { color: colors.muted }]}>
                {query ? `No videos match "${query}"` : 'No videos published yet.'}
              </Text>
            </View>
          }
        />
      )}

      {activeTab === 'Sounds' && (
        <FlatList
          key="search-tab-sounds"
          data={derivedSounds}
          keyExtractor={(item) => `sound-tab-${item.id}`}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleSoundPress(item)}
              style={[styles.soundRow, { borderBottomColor: colors.line }]}
            >
              <View style={[styles.soundThumb, { backgroundColor: colors.surface2 }]}>
                {item.cover ? (
                  <Image
                    source={{ uri: api.resolveMediaUrl(item.cover) }}
                    style={styles.soundThumbImage}
                    contentFit="cover"
                  />
                ) : (
                  <Music size={20} color={colors.brand} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.soundTitle, { color: colors.ink }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={[styles.soundAuthor, { color: colors.muted }]} numberOfLines={1}>
                  {item.author} · {item.duration}
                </Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Music size={40} color={colors.muted} />
              <Text style={[styles.emptyTitle, { color: colors.ink }]}>No sounds found</Text>
              <Text style={[styles.emptySub, { color: colors.muted }]}>
                {query ? `No sounds match "${query}"` : 'No sound tracks available.'}
              </Text>
            </View>
          }
        />
      )}

      {activeTab === 'Hashtags' && (
        <FlatList
          key="search-tab-hashtags"
          data={derivedHashtags}
          keyExtractor={(item) => `hash-tab-${item.id}`}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => handleHashtagPress(item.tag)}
              style={[styles.hashRow, { borderBottomColor: colors.line }]}
            >
              <View style={[styles.hashIcon, { backgroundColor: colors.surface2 }]}>
                <Hash size={18} color={colors.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.hashTag, { color: colors.ink }]}>#{item.tag}</Text>
                <Text style={[styles.hashViews, { color: colors.muted }]}>{item.posts}</Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Hash size={40} color={colors.muted} />
              <Text style={[styles.emptyTitle, { color: colors.ink }]}>No hashtags found</Text>
              <Text style={[styles.emptySub, { color: colors.muted }]}>
                {query ? `No hashtags match "${query}"` : 'No hashtags created yet.'}
              </Text>
            </View>
          }
        />
      )}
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
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  backBtn: {
    padding: 6,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 14,
    paddingHorizontal: 12,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomWidth: 2,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
  },
  listContent: {
    paddingVertical: 8,
    paddingBottom: 40,
  },
  gridContent: {
    padding: 8,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingVertical: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  topGridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
  },
  userHandle: {
    fontSize: 12,
    marginTop: 1,
  },
  userStats: {
    fontSize: 11,
    marginTop: 2,
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  soundThumb: {
    width: 46,
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  soundThumbImage: {
    width: '100%',
    height: '100%',
  },
  soundTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  soundAuthor: {
    fontSize: 12,
    marginTop: 2,
  },
  hashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hashIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hashTag: {
    fontSize: 15,
    fontWeight: '700',
  },
  hashViews: {
    fontSize: 12,
    marginTop: 2,
  },
  videoCard: {
    width: VIDEO_CARD_WIDTH,
    height: VIDEO_CARD_WIDTH * 1.5,
    margin: 4,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0a0a0a',
  },
  videoPoster: {
    width: '100%',
    height: '100%',
  },
  videoOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  videoCaption: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  videoFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  videoAuthor: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 11,
    fontWeight: '500',
    flex: 1,
    marginRight: 4,
  },
  viewsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  viewsCount: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
