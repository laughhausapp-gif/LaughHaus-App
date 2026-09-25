import React, { useState } from 'react';
import { View, StyleSheet, Pressable, StatusBar, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { FeedVideo } from '../../components/feed/FeedVideo';
import { CommentsSheet } from '../../components/feed/CommentsSheet';
import { ShareSheet, MoreSheet } from '../../components/feed/ActionSheets';
import { getVideo } from '../../data/videos';

export default function VideoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const video = getVideo(id ?? 'v1');
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Video Content */}
      <FeedVideo
        video={video}
        isActive={true}
        onComments={() => setCommentsOpen(true)}
        onShare={() => setShareOpen(true)}
        onMore={() => setMoreOpen(true)}
      />

      {/* Floating Back Button */}
      <View style={[styles.safeBack, { top: topPadding + 6 }]} pointerEvents="box-none">
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={24} color="#ffffff" />
        </Pressable>
      </View>

      {/* Sheets */}
      <CommentsSheet
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        count={video.comments}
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
      />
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
});
