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
import { ArrowLeft, Bookmark, Play } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Button } from '../../components/ui/Button';
import { sounds } from '../../data/discover';
import { videos } from '../../data/videos';
import { resolveAsset } from '../../data/assets';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_SIZE = (SCREEN_WIDTH - 4) / 3;

export default function SoundScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sound = sounds.find((s) => s.id === id) ?? sounds[0];
  const { colors } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );
  const [saved, setSaved] = useState(sound.saved ?? false);

  const soundVideos = videos.filter((v) => v.soundId === sound.id);
  const displayVideos = soundVideos.length > 0 ? soundVideos : videos.slice(0, 4);

  const toggleSave = () => {
    setSaved((prev) => {
      const next = !prev;
      toast(next ? 'Sound saved to favorites' : 'Sound removed from favorites');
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
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Sound</Text>
        <Pressable onPress={toggleSave} style={styles.backBtn} hitSlop={12}>
          <Bookmark
            size={22}
            color={saved ? colors.accent : colors.ink}
            fill={saved ? colors.accent : 'none'}
          />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Sound Info Card */}
        <View style={styles.soundHero}>
          <View style={styles.coverWrap}>
            <Image
              source={resolveAsset(sound.cover)}
              style={styles.coverImage}
              contentFit="cover"
            />
            <View style={styles.discHole} />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.soundTitle, { color: colors.ink }]}>{sound.title}</Text>
            <Text style={[styles.soundAuthor, { color: colors.muted }]}>{sound.author}</Text>
            <Text style={[styles.soundStats, { color: colors.muted }]}>
              {sound.videos} videos · {sound.duration}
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
                  soundId: sound.id,
                  soundTitle: sound.title,
                  soundAuthor: sound.author,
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
    borderWidth: 10,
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
