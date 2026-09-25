import React from 'react';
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
import { router } from 'expo-router';
import { ChevronLeft, Lock } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';

const PLANNED_SECTIONS = [
  'LIVE discovery',
  'Following, Trending and Recommended',
  'Live rooms with comments and reactions',
  'Go live with cover, title and category',
  'Moderators and audience controls',
];

export default function LiveScreen() {
  const { colors } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const handleItemPress = (item: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toast(`${item} is coming soon`);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.line,
            backgroundColor: colors.bg,
            paddingTop: topPadding + 6,
          },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={12}
          accessibilityLabel="Back"
        >
          <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>LIVE</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Coming Soon Locked Card */}
        <View
          style={[
            styles.bannerCard,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={styles.badgeRow}>
            <Lock size={16} color={colors.brand} strokeWidth={2.2} />
            <View style={styles.comingSoonBadge}>
              <Text style={styles.comingSoonText}>COMING SOON</Text>
            </View>
          </View>

          <Text style={[styles.headline, { color: colors.ink }]}>
            LIVE is coming soon
          </Text>
          <Text style={[styles.bodyText, { color: colors.muted }]}>
            We're building a place to go live with your people — real-time video, comments and reactions. It isn't open yet, but it's on the way.
          </Text>
        </View>

        {/* Planned Section */}
        <Text style={[styles.sectionTitle, { color: colors.ink }]}>Planned</Text>

        <View style={styles.list}>
          {PLANNED_SECTIONS.map((section) => (
            <Pressable
              key={section}
              onPress={() => handleItemPress(section)}
              style={({ pressed }) => [
                styles.itemCard,
                {
                  backgroundColor: colors.bg,
                  borderColor: colors.line,
                },
                pressed && { opacity: 0.75 },
              ]}
            >
              <Text style={[styles.itemText, { color: colors.ink }]}>
                {section}
              </Text>
              <View style={[styles.lockedBadge, { backgroundColor: colors.surface2 }]}>
                <Text style={[styles.lockedBadgeText, { color: colors.muted }]}>
                  LOCKED
                </Text>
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
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  backBtn: {
    padding: 6,
    borderRadius: 20,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  bannerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  comingSoonBadge: {
    backgroundColor: '#f5c542',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  comingSoonText: {
    color: '#111111',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  headline: {
    fontSize: 19,
    fontWeight: '800',
    marginTop: 14,
    letterSpacing: -0.2,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 26,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  list: {
    gap: 8,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  itemText: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    paddingRight: 10,
  },
  lockedBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3.5,
    borderRadius: 6,
  },
  lockedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
