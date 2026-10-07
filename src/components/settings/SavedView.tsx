import React from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Dimensions,
  StyleSheet,
} from 'react-native';
import { ChevronLeft, Bookmark, Play } from 'lucide-react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { resolveAsset } from '../../data/assets';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_GAP = 8;
const CARD_WIDTH = (SCREEN_WIDTH - 32 - GRID_GAP) / 2;

interface SavedViewProps {
  onBack: () => void;
  savedVideos?: any[];
}

export function SavedView({ onBack, savedVideos = [] }: SavedViewProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line }]}>
        <Pressable onPress={onBack} style={styles.backBtn} hitSlop={12}>
          <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Saved</Text>
        <View style={{ width: 24 }} />
      </View>

      {savedVideos.length > 0 ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.grid}>
          {savedVideos.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => router.push(`/video/${item.id}` as any)}
              style={[styles.card, { backgroundColor: colors.surface }]}
            >
              <Image
                source={resolveAsset(item.poster || item.thumbnailUrl)}
                style={styles.thumb}
                contentFit="cover"
              />
              <View style={styles.cardOverlay}>
                <Text style={styles.caption} numberOfLines={2}>
                  {item.caption || 'Saved Video'}
                </Text>
                <View style={styles.cardFooter}>
                  <Text style={styles.author} numberOfLines={1}>
                    @{item.user?.username || 'creator'}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <Play size={10} color="#ffffff" fill="#ffffff" />
                    <Text style={styles.views}>{item.views || '0'}</Text>
                  </View>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconCircle, { backgroundColor: colors.surface }]}>
            <Bookmark size={32} color={colors.muted} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.ink }]}>No saved videos yet</Text>
          <Text style={[styles.emptyDesc, { color: colors.muted }]}>
            Bookmark videos you love by tapping the bookmark icon on any post.
          </Text>
          <Pressable
            onPress={() => {
              onBack();
              router.replace('/(tabs)');
            }}
            style={[styles.discoverBtn, { backgroundColor: colors.brand }]}
          >
            <Text style={styles.discoverBtnText}>Explore videos</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: GRID_GAP,
    paddingVertical: 16,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_WIDTH * 1.5,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  thumb: { width: '100%', height: '100%' },
  cardOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  caption: { fontSize: 12, fontWeight: '600', color: '#ffffff', lineHeight: 16 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  author: { fontSize: 11, color: 'rgba(255,255,255,0.85)', flex: 1, marginRight: 4 },
  views: { fontSize: 10, color: '#ffffff', fontWeight: '600' },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  emptyDesc: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  discoverBtn: {
    paddingHorizontal: 24,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discoverBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
});
