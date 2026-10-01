import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Pressable, StatusBar, Platform, ActivityIndicator } from 'react-native';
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

export default function VideoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const initial = id ? getVideo(id) : null;
  const hasInitialMedia = Boolean(initial?.poster || initial?.videoUri);
  const [video, setVideo] = useState<Video | null>(hasInitialMedia ? initial : null);
  const [loading, setLoading] = useState<boolean>(!hasInitialMedia);

  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    let isMounted = true;

    api.getVideoById(id)
      .then((data) => {
        if (!isMounted || !data) return;
        if (data.user) {
          registerUser(formatBackendUser(data.user));
        }
        const formatted = formatBackendVideo(data);
        registerVideo(formatted);
        setVideo(formatted);
        api.recordView(id);
      })
      .catch((err) => {
        console.warn('Could not load video details from API:', err?.message || err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Video Content or Loading Indicator */}
      {video ? (
        <FeedVideo
          video={video}
          isActive={true}
          onComments={() => setCommentsOpen(true)}
          onShare={() => setShareOpen(true)}
          onMore={() => setMoreOpen(true)}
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
      {video && (
        <>
          <CommentsSheet
            open={commentsOpen}
            onClose={() => setCommentsOpen(false)}
            count={video.comments}
            videoId={video.id}
            onCommentAdded={(newCount) => {
              setVideo((prev: any) => (prev ? { ...prev, comments: String(newCount) } : prev));
            }}
            onCommentCountSync={(newCount) => {
              setVideo((prev: any) => {
                if (!prev) return prev;
                const curr = parseInt(String(prev.comments || '0').replace(/,/g, ''), 10) || 0;
                if (curr === newCount) return prev;
                return { ...prev, comments: String(newCount) };
              });
            }}
          />
          <ShareSheet
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            video={video}
          />
          <MoreSheet
            open={moreOpen}
            onClose={() => setMoreOpen(false)}
            video={video}
            onDelete={() => {
              setMoreOpen(false);
              router.back();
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
