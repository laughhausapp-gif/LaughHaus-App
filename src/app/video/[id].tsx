import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  StatusBar,
  Platform,
  ActivityIndicator,
  FlatList,
  Dimensions,
  ViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { FeedVideo } from '../../components/feed/FeedVideo';
import { CommentsSheet } from '../../components/feed/CommentsSheet';
import { ShareSheet, MoreSheet } from '../../components/feed/ActionSheets';
import { getVideo, formatBackendVideo, registerVideo } from '../../data/videos';
import { registerUser } from '../../data/users';
import { formatBackendUser } from '../../contexts/AppContext';
import { api } from '../../services/api/client';
import { Video } from '../../types';

const { height: WINDOW_HEIGHT } = Dimensions.get('window');

export default function VideoDetailScreen() {
  const { id, userId } = useLocalSearchParams<{ id: string; userId?: string }>();
  const initial = id ? getVideo(id) : null;
  const hasInitialMedia = Boolean(initial?.poster || initial?.videoUri);

  const [videosList, setVideosList] = useState<Video[]>(initial ? [initial] : []);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState<boolean>(!hasInitialMedia);
  const flatListRef = useRef<FlatList>(null);

  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [screenHeight, setScreenHeight] = useState(WINDOW_HEIGHT);

  // Load target video and creator's other videos
  useEffect(() => {
    if (!id) return;
    let isMounted = true;

    async function loadData() {
      try {
        let currentTarget = initial;
        if (!currentTarget || !currentTarget.videoUri) {
          const fetched = await api.getVideoById(id);
          if (fetched && isMounted) {
            if (fetched.user) registerUser(formatBackendUser(fetched.user));
            currentTarget = formatBackendVideo(fetched);
            registerVideo(currentTarget);
          }
        }

        const effectiveUserId = userId || currentTarget?.userId;
        if (effectiveUserId && isMounted) {
          const userVideosData = await api.getUserVideos(effectiveUserId).catch(() => []);
          if (Array.isArray(userVideosData) && userVideosData.length > 0 && isMounted) {
            const formattedList = userVideosData.map(formatBackendVideo);
            // #13: Always anchor the tapped video at index 0 followed by the creator's other videos
            // so tapping any profile video ALWAYS opens the exact clip selected (never racing scrollToIndex)
            const targetIdx = formattedList.findIndex((v) => v.id === id);
            let orderedList: Video[];
            if (targetIdx >= 0) {
              orderedList = [
                ...formattedList.slice(targetIdx),
                ...formattedList.slice(0, targetIdx),
              ];
            } else if (currentTarget) {
              orderedList = [currentTarget, ...formattedList];
            } else {
              orderedList = formattedList;
            }
            setVideosList(orderedList);
            setActiveIndex(0);
          } else if (currentTarget && isMounted) {
            setVideosList([currentTarget]);
          }
        } else if (currentTarget && isMounted) {
          setVideosList([currentTarget]);
        }
      } catch (err) {
        console.warn('Could not load user video feed:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    api.recordView(id);

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, userId]);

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

  const currentVideo = videosList[activeIndex] || videosList[0];

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        if (h > 0) setScreenHeight(h);
      }}
    >
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {videosList.length > 0 ? (
        <FlatList
          ref={flatListRef}
          data={videosList}
          keyExtractor={(item) => item.id}
          pagingEnabled
          disableIntervalMomentum={true}
          showsVerticalScrollIndicator={false}
          snapToInterval={screenHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          windowSize={5}
          initialNumToRender={2}
          maxToRenderPerBatch={3}
          removeClippedSubviews={false}
          getItemLayout={(_, index) => ({
            length: screenHeight,
            offset: screenHeight * index,
            index,
          })}
          onScrollToIndexFailed={(info) => {
            setTimeout(() => {
              flatListRef.current?.scrollToIndex({ index: info.index, animated: false });
            }, 100);
          }}
          renderItem={({ item, index }) => (
            <FeedVideo
              video={item}
              isActive={index === activeIndex}
              shouldPreload={Math.abs(index - activeIndex) <= 1}
              itemHeight={screenHeight}
              bottomInset={Math.max(insets.bottom, Platform.OS === 'android' ? 12 : 0)}
              onComments={() => setCommentsOpen(true)}
              onShare={() => setShareOpen(true)}
              onMore={() => setMoreOpen(true)}
            />
          )}
        />
      ) : loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FF3045" />
        </View>
      ) : (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#FF3045" />
        </View>
      )}

      {/* Floating Back Button */}
      <View style={[styles.safeBack, { top: topPadding + 6 }]} pointerEvents="box-none">
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={24} color="#ffffff" />
        </Pressable>
      </View>

      {/* Sheets */}
      {currentVideo && (
        <>
          <CommentsSheet
            open={commentsOpen}
            onClose={() => setCommentsOpen(false)}
            count={currentVideo.comments}
            videoId={currentVideo.id}
            onCommentAdded={(newCount) => {
              setVideosList((prev) =>
                prev.map((v) => (v.id === currentVideo.id ? { ...v, comments: String(newCount) } : v))
              );
            }}
          />
          <ShareSheet
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            video={currentVideo}
          />
          <MoreSheet
            open={moreOpen}
            onClose={() => setMoreOpen(false)}
            video={currentVideo}
            onDelete={(deletedId) => {
              setMoreOpen(false);
              setVideosList((prev) => prev.filter((v) => v.id !== deletedId));
              if (videosList.length <= 1) {
                router.back();
              }
            }}
            onNotInterested={(notInterestedId) => {
              setVideosList((prev) => prev.filter((v) => v.id !== notInterestedId));
              if (videosList.length <= 1) {
                router.back();
              }
            }}
            onReport={(reportedId) => {
              setVideosList((prev) => prev.filter((v) => v.id !== reportedId));
              if (videosList.length <= 1) {
                router.back();
              }
            }}
            onBlockUser={(blockedUserId) => {
              setVideosList((prev) => {
                const remaining = prev.filter((v) => v.userId !== blockedUserId);
                if (remaining.length === 0) {
                  router.back();
                }
                return remaining;
              });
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
  safeBack: {
    position: 'absolute',
    top: 10,
    left: 16,
    zIndex: 50,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
  },
});
