import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Dimensions,
  ViewToken,
  StatusBar,
  LayoutChangeEvent,
  Platform,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, Plus } from 'lucide-react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { FeedVideo } from '../../components/feed/FeedVideo';
import { CommentsSheet } from '../../components/feed/CommentsSheet';
import { ShareSheet, MoreSheet } from '../../components/feed/ActionSheets';
import { Avatar } from '../../components/ui/Avatar';
import { users, currentUser, registerUser } from '../../data/users';
import { Video } from '../../types';
import { formatBackendVideo } from '../../data/videos';
import { useApp, formatBackendUser } from '../../contexts/AppContext';
import { useUpload } from '../../contexts/UploadContext';
import { api } from '../../services/api/client';

const { height: WINDOW_HEIGHT } = Dimensions.get('window');

const FEED_TABS = ['For You', 'Following', 'LIVE'] as const;
type FeedTab = (typeof FEED_TABS)[number];

export default function HomeScreen() {
  const { guard, user: authUser } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [activeTab, setActiveTab] = useState<FeedTab>('For You');
  const [activeIndex, setActiveIndex] = useState(0);
  const [feedHeight, setFeedHeight] = useState(WINDOW_HEIGHT - 80);

  // Sheets state
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // Live Backend Feed State
  const [liveVideos, setLiveVideos] = useState<Video[]>([]);
  const [liveStories, setLiveStories] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [feedLoading, setFeedLoading] = useState(true);
  const [mutedVideoIds, setMutedVideoIds] = useState<Set<string>>(new Set());

  const loadFeed = useCallback(async () => {
    try {
      const tabKey = activeTab === 'Following' ? 'following' : 'for_you';
      const res = await api.getFeed(tabKey, 1, 20);
      if (res?.data && res.data.length > 0) {
        res.data.forEach((v: any) => {
          if (v.user) {
            registerUser(formatBackendUser(v.user));
          }
        });
        const validData = res.data.filter(
          (v: any) =>
            (v.playbackUrl || v.thumbnailUrl) &&
            !v.playbackUrl?.endsWith('.txt') &&
            v.id !== 'v1' &&
            v.id !== 'v2' &&
            v.id !== 'v3' &&
            v.user?.username !== 'amarabell' &&
            v.user?.username !== 'marcus_comedy'
        );
        const formatted = validData.map(formatBackendVideo);
        setLiveVideos(formatted);
        if (formatted[0]) {
          setActiveVideo(formatted[0]);
        }
      } else {
        setLiveVideos([]);
      }
    } catch {
      setLiveVideos([]);
    } finally {
      setFeedLoading(false);
    }
  }, [activeTab]);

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

  const { completedUploadsCount } = useUpload();
  const lastCompletedRef = useRef(completedUploadsCount);

  React.useEffect(() => {
    loadFeed();
    loadStories();
  }, [loadFeed, loadStories]);

  React.useEffect(() => {
    if (completedUploadsCount > lastCompletedRef.current) {
      lastCompletedRef.current = completedUploadsCount;
      loadFeed();
      loadStories();
    }
  }, [completedUploadsCount, loadFeed, loadStories]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadFeed(), loadStories()]);
    setRefreshing(false);
  };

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
    if (tab === 'LIVE') {
      guard(() => router.push('/live' as any));
      return;
    }
    if (tab !== activeTab) {
      setFeedLoading(true);
      setActiveIndex(0);
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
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
        data={feedList}
        keyExtractor={(item) => item.id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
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
            <View style={[styles.emptyContainer, { height: feedHeight, justifyContent: 'center', alignItems: 'center' }]}>
              <ActivityIndicator size="large" color="#e51b2b" />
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
                    {tab === 'LIVE' && (
                      <View style={styles.soonBadge}>
                        <Text style={styles.soonText}>SOON</Text>
                      </View>
                    )}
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

        {/* Stories Tray */}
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
