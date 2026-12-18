import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { Plus, Search } from 'lucide-react-native';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  ViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MoreSheet, ShareSheet } from '../../components/feed/ActionSheets';
import { CommentsSheet } from '../../components/feed/CommentsSheet';
import { FeedVideo } from '../../components/feed/FeedVideo';
import { Avatar } from '../../components/ui/Avatar';
import { formatBackendUser, useApp } from '../../contexts/AppContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useUpload } from '../../contexts/UploadContext';
import { userInteractions } from '../../data/userInteractions';
import { currentUser, registerUser, users } from '../../data/users';
import { formatBackendVideo } from '../../data/videos';
import { api } from '../../services/api/client';
import { Video } from '../../types';

const { height: WINDOW_HEIGHT } = Dimensions.get('window');
const FEED_CACHE_KEY = 'laughhaus.cached_feed_for_you';

const FEED_TABS = ['For You', 'Following'] as const;
type FeedTab = (typeof FEED_TABS)[number];

export default function HomeScreen() {
  const { guard, user: authUser, homeRefreshCount } = useApp();
  const { prefs } = usePreferences();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [activeTab, setActiveTab] = useState<FeedTab>('For You');
  const [storiesVisible, setStoriesVisible] = useState(true);
  const storiesAnim = useRef(new Animated.Value(1)).current;
  const storiesVisibleRef = useRef(true);

  const setStoriesShown = useCallback(
    (visible: boolean) => {
      if (storiesVisibleRef.current === visible) return;
      storiesVisibleRef.current = visible;
      setStoriesVisible(visible);
      Animated.timing(storiesAnim, {
        toValue: visible ? 1 : 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    },
    [storiesAnim]
  );

  // Restore stories strip whenever the user returns to the Home tab
  useFocusEffect(
    useCallback(() => {
      setStoriesShown(true);
    }, [setStoriesShown])
  );

  const handleFeedScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      if (y > 24 && storiesVisibleRef.current) {
        setStoriesShown(false);
      } else if (y <= 12 && !storiesVisibleRef.current) {
        setStoriesShown(true);
      }
    },
    [setStoriesShown]
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [feedHeight, setFeedHeight] = useState(WINDOW_HEIGHT - 80);
  const flatListRef = useRef<FlatList<Video>>(null);
  const lastHomeRefreshRef = useRef<number>(homeRefreshCount);

  // Sheets state
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // Live Backend Feed State (#6, #7, #10, #12)
  const [liveVideos, setLiveVideos] = useState<Video[]>([]);
  const [liveStories, setLiveStories] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [feedLoading, setFeedLoading] = useState(true);
  const [mutedVideoIds, setMutedVideoIds] = useState<Set<string>>(new Set());
  const sessionSeedRef = useRef<string>(String(Date.now()));
  const pageRef = useRef<number>(1);
  const hasMoreRef = useRef<boolean>(true);
  const loadingMoreRef = useRef<boolean>(false);
  const cycleCountRef = useRef<number>(0);

  // #10: Instantly hydrate cached For You feed on launch so users never see a blank screen
  React.useEffect(() => {
    if (activeTab !== 'For You') return;
    AsyncStorage.getItem(FEED_CACHE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setLiveVideos((prev) => (prev.length === 0 ? parsed : prev));
          setFeedLoading(false);
        }
      })
      .catch(() => { });
  }, [activeTab]);

  const filterAndFormatFeed = useCallback((rawList: any[]) => {
    rawList.forEach((v: any) => {
      if (v.user) {
        registerUser(formatBackendUser(v.user));
      }
    });
    const blockedKeywords = (prefs.filteredKeywords || []).map((k) => k.toLowerCase().trim()).filter(Boolean);
    const restrictedWords = prefs.restrictedMode
      ? ['nsfw', '18+', 'explicit', 'gore', 'violence', 'porn', 'xxx']
      : [];
    const allHiddenWords = [...blockedKeywords, ...restrictedWords];

    const validData = rawList.filter((v: any) => {
      if (
        !(v.playbackUrl || v.thumbnailUrl) ||
        v.playbackUrl?.endsWith('.txt') ||
        v.id === 'v1' ||
        v.id === 'v2' ||
        v.id === 'v3' ||
        v.user?.username === 'amarabell' ||
        v.user?.username === 'marcus_comedy' ||
        userInteractions.reportedVideos.has(v.id) ||
        userInteractions.blockedUsers.has(v.userId || v.user?.id || '')
      ) {
        return false;
      }
      if (allHiddenWords.length > 0) {
        const searchable = `${v.caption || ''} ${(Array.isArray(v.tags) ? v.tags.join(' ') : '')}`.toLowerCase();
        if (allHiddenWords.some((w) => searchable.includes(w))) {
          return false;
        }
      }
      return true;
    });
    return validData.map(formatBackendVideo);
  }, [prefs.filteredKeywords, prefs.restrictedMode]);

  const loadFeed = useCallback(async (rotateSeed = false) => {
    if (rotateSeed) {
      sessionSeedRef.current = String(Date.now());
    }
    pageRef.current = 1;
    hasMoreRef.current = true;
    cycleCountRef.current = 0;

    try {
      const tabKey = activeTab === 'Following' ? 'following' : 'for_you';
      const res = await api.getFeed(tabKey, 1, 20, {
        seed: tabKey === 'for_you' ? sessionSeedRef.current : undefined,
        interests: tabKey === 'for_you' && prefs.personalized ? prefs.interests : undefined,
      });
      if (res?.data && res.data.length > 0) {
        let formatted = filterAndFormatFeed(res.data);
        // When user explicitly refreshes (pull-to-refresh or Home tab tap), reshuffle so they immediately see fresh order
        if (rotateSeed && formatted.length > 1) {
          formatted = [...formatted];
          for (let i = formatted.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [formatted[i], formatted[j]] = [formatted[j], formatted[i]];
          }
        }
        setLiveVideos(formatted);
        hasMoreRef.current = Boolean(res.hasMore);
        if (formatted[0]) {
          setActiveVideo(formatted[0]);
        }
        if (tabKey === 'for_you') {
          AsyncStorage.setItem(FEED_CACHE_KEY, JSON.stringify(formatted.slice(0, 12))).catch(() => { });
        }
      } else {
        setLiveVideos([]);
        hasMoreRef.current = false;
      }
    } catch {
      // Keep any cached videos visible on transient network error
    } finally {
      setFeedLoading(false);
    }
  }, [activeTab, prefs.interests, prefs.personalized, filterAndFormatFeed]);

  // #7: Infinite scrolling + seamless feed looping so the feed never hits a dead end
  const loadMoreFeed = useCallback(async () => {
    if (loadingMoreRef.current || feedLoading) return;
    loadingMoreRef.current = true;
    try {
      const tabKey = activeTab === 'Following' ? 'following' : 'for_you';
      if (hasMoreRef.current) {
        const nextPage = pageRef.current + 1;
        const res = await api.getFeed(tabKey, nextPage, 20, {
          seed: tabKey === 'for_you' ? sessionSeedRef.current : undefined,
          interests: tabKey === 'for_you' ? prefs.interests : undefined,
        });
        if (res?.data && res.data.length > 0) {
          const formatted = filterAndFormatFeed(res.data);
          pageRef.current = nextPage;
          hasMoreRef.current = Boolean(res.hasMore);
          setLiveVideos((prev) => {
            const existingIds = new Set(prev.map((v) => v.id));
            const uniqueNew = formatted.filter((v) => !existingIds.has(v.id));
            return uniqueNew.length > 0 ? [...prev, ...uniqueNew] : prev;
          });
        } else {
          hasMoreRef.current = false;
        }
      } else if (tabKey === 'for_you' && liveVideos.length > 0 && cycleCountRef.current < 10) {
        // Loop/cycle with a fresh rotated batch so users can keep scrolling continuously
        cycleCountRef.current += 1;
        const cycle = cycleCountRef.current;
        const rotatedSeed = `${sessionSeedRef.current}-c${cycle}`;
        const res = await api.getFeed('for_you', 1, 20, {
          seed: rotatedSeed,
          interests: prefs.interests,
        });
        if (res?.data && res.data.length > 0) {
          const formatted = filterAndFormatFeed(res.data);
          setLiveVideos((prev) => [...prev, ...formatted]);
        }
      }
    } catch {
      // Ignore transient pagination error
    } finally {
      loadingMoreRef.current = false;
    }
  }, [activeTab, feedLoading, liveVideos.length, prefs.interests, filterAndFormatFeed]);

  const loadStories = useCallback(async () => {
    try {
      const storiesRes = await api.getStories();
      if (Array.isArray(storiesRes)) {
        setLiveStories(storiesRes);
      }
    } catch {
      setLiveStories([]);
    }
  }, []);

  const { completedUploadsCount, lastCompletedVideoId } = useUpload();
  const lastCompletedRef = useRef(completedUploadsCount);

  React.useEffect(() => {
    loadFeed();
    loadStories();
  }, [loadFeed, loadStories]);

  React.useEffect(() => {
    if (completedUploadsCount > lastCompletedRef.current) {
      lastCompletedRef.current = completedUploadsCount;
      (async () => {
        await Promise.all([loadFeed(), loadStories()]);
        if (lastCompletedVideoId) {
          try {
            const uploadedRaw = await api.getVideoById(lastCompletedVideoId).catch(() => null);
            if (uploadedRaw) {
              if (uploadedRaw.user) registerUser(formatBackendUser(uploadedRaw.user));
              const formattedNew = formatBackendVideo(uploadedRaw);
              setLiveVideos((prev) => [
                formattedNew,
                ...prev.filter((v) => v.id !== formattedNew.id),
              ]);
              setActiveVideo(formattedNew);
            }
          } catch { }
        }
        setActiveIndex(0);
        flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
      })();
    }
  }, [completedUploadsCount, lastCompletedVideoId, loadFeed, loadStories]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setStoriesShown(true);
    await Promise.all([loadFeed(true), loadStories()]);
    setActiveIndex(0);
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    setRefreshing(false);
  }, [loadFeed, loadStories, setStoriesShown]);

  // Tapping Home tab refreshes & reshuffles the feed and scrolls back to top
  React.useEffect(() => {
    if (homeRefreshCount > lastHomeRefreshRef.current) {
      lastHomeRefreshRef.current = homeRefreshCount;
      onRefresh();
    }
  }, [homeRefreshCount, onRefresh]);

  const feedList = liveVideos;
  const recordedViewsRef = useRef<Set<string>>(new Set());

  // Record view count for active video
  React.useEffect(() => {
    const currentVideo = feedList[activeIndex];
    if (currentVideo?.id && !recordedViewsRef.current.has(currentVideo.id)) {
      recordedViewsRef.current.add(currentVideo.id);
      api.recordView(currentVideo.id);
    }
  }, [activeIndex, feedList]);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index !== null) {
        setActiveIndex(viewableItems[0].index);
      }
    },
    []
  );

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const handleTabPress = (tab: FeedTab) => {
    if (tab !== activeTab) {
      setFeedLoading(true);
      setActiveIndex(0);
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
    setActiveTab(tab);
  };

  const onFeedLayout = (e: LayoutChangeEvent) => {
    const { height } = e.nativeEvent.layout;
    if (height > 0 && Math.abs(height - feedHeight) > 2) {
      setFeedHeight(height);
    }
  };

  const usersWithStory = users.filter((u) => u.hasStory);

  return (
    <View style={styles.container} onLayout={onFeedLayout}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Vertical Video Paging Feed */}
      <FlatList
        ref={flatListRef}
        data={feedList}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        pagingEnabled
        disableIntervalMomentum={true}
        showsVerticalScrollIndicator={false}
        onScroll={handleFeedScroll}
        scrollEventThrottle={16}
        onEndReached={loadMoreFeed}
        onEndReachedThreshold={0.6}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FF3045"
            colors={['#FF3045']}
            progressViewOffset={Platform.OS === 'android' ? topPadding + 110 : 0}
          />
        }
        snapToInterval={feedHeight}
        snapToAlignment="start"
        decelerationRate="fast"
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        windowSize={5}
        initialNumToRender={2}
        maxToRenderPerBatch={3}
        removeClippedSubviews={false}
        getItemLayout={(_, index) => ({
          length: feedHeight,
          offset: feedHeight * index,
          index,
        })}
        renderItem={({ item, index }) => (
          <FeedVideo
            video={item}
            isActive={index === activeIndex}
            shouldPreload={Math.abs(index - activeIndex) <= 1}
            itemHeight={feedHeight}
            isMuted={mutedVideoIds.has(item.id)}
            onComments={() => {
              setActiveVideo(item);
              setCommentsOpen(true);
            }}
            onShare={() => {
              setActiveVideo(item);
              setShareOpen(true);
            }}
            onMore={() => {
              setActiveVideo(item);
              setMoreOpen(true);
            }}
          />
        )}
        ListEmptyComponent={
          feedLoading || refreshing ? (
            <View style={[styles.emptyContainer, { height: feedHeight, justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 36, paddingTop: topPadding + 90 }]}>
              <View style={{ alignItems: 'center', marginTop: 120, gap: 12 }}>
                <ActivityIndicator size="large" color="#ff3045" />
                <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '600' }}>Loading laughs...</Text>
              </View>
              <View style={{ width: '100%', gap: 10 }}>
                <View style={{ width: 140, height: 14, borderRadius: 7, backgroundColor: 'rgba(255,255,255,0.12)' }} />
                <View style={{ width: '75%', height: 12, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.08)' }} />
                <View style={{ width: '50%', height: 12, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.08)' }} />
              </View>
            </View>
          ) : (
            <View style={[styles.emptyContainer, { height: feedHeight }]}>
              <Text style={styles.emptyTitle}>No videos yet</Text>
              <Text style={styles.emptySubtitle}>
                {activeTab === 'Following'
                  ? 'Follow creators to see their videos here!'
                  : 'Be the first to share a laugh on LaughHaus!'}
              </Text>
              <Pressable
                onPress={() => guard(() => router.push('/camera' as any))}
                style={styles.emptyBtn}
              >
                <Text style={styles.emptyBtnText}>Create Video</Text>
              </Pressable>
            </View>
          )
        }
      />

      {/* Floating Header (Tabs + Search) */}
      <View
        style={[styles.headerSafeArea, { paddingTop: topPadding + 4 }]}
        pointerEvents="box-none"
      >
        <View style={styles.header}>
          {/* Spacer to balance Search button on the right */}
          <View style={styles.headerSpacer} />

          {/* Centered Feed Tabs */}
          <View style={styles.tabsRow}>
            {FEED_TABS.map((tab) => {
              const selected = activeTab === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => handleTabPress(tab)}
                  style={styles.tabBtn}
                  hitSlop={8}
                >
                  <View style={styles.tabContentRow}>
                    <Text
                      style={[
                        styles.tabText,
                        selected && styles.tabTextActive,
                      ]}
                    >
                      {tab}
                    </Text>
                  </View>
                  {selected && <View style={styles.tabIndicator} />}
                </Pressable>
              );
            })}
          </View>

          {/* Search Icon */}
          <Pressable
            onPress={() => router.push('/search' as any)}
            style={styles.searchBtn}
            hitSlop={10}
          >
            <Search size={22} color="#ffffff" strokeWidth={2.4} />
          </Pressable>
        </View>

        {/* Stories Tray (hides smoothly on scroll, returns when user returns to Home) */}
        <Animated.View
          pointerEvents={storiesVisible ? 'auto' : 'none'}
          style={{
            opacity: storiesAnim,
            transform: [
              {
                translateY: storiesAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-24, 0],
                }),
              },
            ],
          }}
        >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.storiesContainer}
          style={styles.storiesScroll}
        >
          {/* User's Own Story */}
          {(() => {
            const myUser = authUser || currentUser;
            const myId = authUser?.id;
            const myUsername = (authUser?.username || currentUser?.username || '').toLowerCase().replace(/^@/, '');
            const myStory = liveStories.find((s) => {
              const sId = s.user?.id;
              const sUsername = (s.user?.username || '').toLowerCase().replace(/^@/, '');
              return (myId && sId === myId) || (myUsername && sUsername === myUsername);
            });
            const targetStoryUserId = myId || myStory?.user?.id || 'me';
            return (
              <Pressable
                onPress={() =>
                  guard(() => {
                    if (myStory) {
                      router.push(`/story/${targetStoryUserId}` as any);
                    } else {
                      router.push('/create/story' as any);
                    }
                  })
                }
                style={styles.storyItem}
              >
                <View style={{ position: 'relative' }}>
                  <Avatar src={myUser?.avatar || currentUser.avatar} size={48} ring={myStory ? 'story' : undefined} />
                  {!myStory && (
                    <View style={styles.storyPlus}>
                      <Plus size={10} color="#ffffff" strokeWidth={3} />
                    </View>
                  )}
                </View>
                <Text style={styles.storyUsername} numberOfLines={1}>
                  Your story
                </Text>
              </Pressable>
            );
          })()}

          {/* Other Users' Stories from live backend */}
          {liveStories
            .filter((s) => {
              const myId = authUser?.id;
              const myUsername = (authUser?.username || currentUser?.username || '').toLowerCase().replace(/^@/, '');
              const sId = s.user?.id;
              const sUsername = (s.user?.username || '').toLowerCase().replace(/^@/, '');
              const isMine = (myId && sId === myId) || (myUsername && sUsername === myUsername);
              return !isMine;
            })
            .map((entry) => (
              <Pressable
                key={entry.user.id}
                onPress={() => guard(() => router.push(`/story/${entry.user.id}` as any))}
                style={styles.storyItem}
              >
                <Avatar src={entry.user.avatar} size={48} ring="story" />
                <Text style={styles.storyUsername} numberOfLines={1}>
                  {entry.user.username}
                </Text>
              </Pressable>
            ))}

          {/* Fallback mock stories if few live stories */}
          {liveStories.length <= 1 &&
            usersWithStory.map((u) => (
              <Pressable
                key={`mock_${u.id}`}
                onPress={() => guard(() => router.push(`/story/${u.id}` as any))}
                style={styles.storyItem}
              >
                <Avatar src={u.avatar} size={48} ring="story" />
                <Text style={styles.storyUsername} numberOfLines={1}>
                  {u.username}
                </Text>
              </Pressable>
            ))}
        </ScrollView>
        </Animated.View>
      </View>

      {/* Sheets */}
      {activeVideo && (
        <>
          <CommentsSheet
            open={commentsOpen}
            onClose={() => setCommentsOpen(false)}
            count={activeVideo.comments}
            videoId={activeVideo.id}
            onCommentAdded={(newCount) => {
              setActiveVideo((prev) => (prev ? { ...prev, comments: String(newCount) } : prev));
              setLiveVideos((prev) =>
                prev.map((v) => (v.id === activeVideo.id ? { ...v, comments: String(newCount) } : v))
              );
            }}
            onCommentCountSync={(newCount) => {
              setActiveVideo((prev) => {
                if (!prev) return prev;
                const curr = parseInt(String(prev.comments || '0').replace(/,/g, ''), 10) || 0;
                if (curr === newCount) return prev;
                return { ...prev, comments: String(newCount) };
              });
              setLiveVideos((prev) => {
                const target = prev.find((v) => v.id === activeVideo.id);
                if (!target) return prev;
                const curr = parseInt(String(target.comments || '0').replace(/,/g, ''), 10) || 0;
                if (curr === newCount) return prev;
                return prev.map((v) => (v.id === activeVideo.id ? { ...v, comments: String(newCount) } : v));
              });
            }}
          />
          <ShareSheet
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            video={activeVideo}
          />
          <MoreSheet
            open={moreOpen}
            onClose={() => setMoreOpen(false)}
            video={activeVideo}
            onDelete={(deletedId) => {
              setLiveVideos((prev) => prev.filter((v) => v.id !== deletedId));
              setMoreOpen(false);
            }}
            onNotInterested={(id) => {
              setLiveVideos((prev) => prev.filter((v) => v.id !== id));
            }}
            onReport={(id) => {
              setLiveVideos((prev) => prev.filter((v) => v.id !== id));
            }}
            onBlockUser={(userId) => {
              setLiveVideos((prev) => prev.filter((v) => v.userId !== userId));
            }}
            onToggleMute={() => {
              if (activeVideo?.id) {
                setMutedVideoIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(activeVideo.id)) {
                    next.delete(activeVideo.id);
                  } else {
                    next.add(activeVideo.id);
                  }
                  return next;
                });
              }
            }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  headerSafeArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerSpacer: {
    width: 36,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  tabBtn: {
    alignItems: 'center',
    paddingVertical: 4,
    position: 'relative',
  },
  tabContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tabText: {
    color: 'rgba(255, 255, 255, 0.65)',
    fontSize: 16,
    fontWeight: '700',
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  tabTextActive: {
    color: '#ffffff',
  },
  soonBadge: {
    backgroundColor: '#f5c542',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  soonText: {
    color: '#111111',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: -2,
    left: 4,
    right: 4,
    height: 2.5,
    backgroundColor: '#e51b2b',
    borderRadius: 2,
  },
  searchBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storiesScroll: {
    marginTop: 8,
  },
  storiesContainer: {
    paddingHorizontal: 16,
    gap: 14,
  },
  storyItem: {
    alignItems: 'center',
    width: 58,
  },
  storyPlus: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#e51b2b',
    borderWidth: 2,
    borderColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyUsername: {
    color: '#ffffff',
    fontSize: 10,
    marginTop: 4,
    textAlign: 'center',
    fontWeight: '500',
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyTitle: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    color: '#999999',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  emptyBtn: {
    backgroundColor: '#FF3045',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  emptyBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
