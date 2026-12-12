import React, { useState, useEffect } from 'react';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Check, Sparkles } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Avatar, VerifiedBadge } from '../components/ui/Avatar';
import { categories } from '../data/discover';
import { useTheme } from '../contexts/ThemeContext';
import { usePreferences } from '../contexts/PreferencesContext';
import { useApp, formatBackendUser } from '../contexts/AppContext';
import { api } from '../services/api/client';
import { User } from '../types';

const ONBOARDING_KEY = 'laughhaus.onboarding_interests_done';

export default function OnboardingInterestsScreen() {
  const { colors } = useTheme();
  const { prefs, setPref } = usePreferences();
  const { signedIn } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? StatusBar.currentHeight || 28 : 0
  );

  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    prefs.interests?.length ? prefs.interests : ['Fun', 'Comedy', 'Pranks']
  );
  const [suggestedCreators, setSuggestedCreators] = useState<User[]>([]);
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    api
      .searchUsers('')
      .then((res) => {
        if (Array.isArray(res)) {
          const valid = res
            .filter(
              (u: any) =>
                u &&
                u.id &&
                u.username !== 'amarabell' &&
                u.username !== 'marcus_comedy' &&
                u.username !== 'elena_dance'
            )
            .slice(0, 8)
            .map(formatBackendUser);
          setSuggestedCreators(valid);
        }
      })
      .catch(() => {});
  }, []);

  const toggleInterest = (cat: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedInterests((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleFollowCreator = (creatorId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setFollowedIds((prev) => {
      const next = new Set(prev);
      if (next.has(creatorId)) {
        next.delete(creatorId);
      } else {
        next.add(creatorId);
      }
      return next;
    });
    if (signedIn) {
      api.toggleFollow(creatorId).catch(() => {});
    }
  };

  const handleFinish = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (selectedInterests.length > 0) {
      setPref('interests', selectedInterests);
    }
    await AsyncStorage.setItem(ONBOARDING_KEY, 'true').catch(() => {});
    router.replace('/(tabs)');
  };

  const handleSkip = async () => {
    await AsyncStorage.setItem(ONBOARDING_KEY, 'true').catch(() => {});
    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right', 'bottom']}>
      <StatusBar barStyle="light-content" />

      {/* Top Skip Row */}
      <View style={[styles.header, { paddingTop: topPadding + 8 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Sparkles size={18} color={colors.brand} />
          <Text style={[styles.stepTag, { color: colors.brand }]}>Personalize your feed</Text>
        </View>
        <Pressable onPress={handleSkip} hitSlop={12}>
          <Text style={[styles.skipText, { color: colors.muted }]}>Skip</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={[styles.title, { color: colors.ink }]}>What makes you laugh?</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          Pick a few interests so your For You feed starts with videos you love. You can change these anytime in Settings.
        </Text>

        {/* Interest Chips */}
        <View style={styles.chipsWrap}>
          {categories
            .filter((c) => c !== 'Trending')
            .map((cat) => {
              const active = selectedInterests.includes(cat);
              return (
                <Pressable
                  key={cat}
                  onPress={() => toggleInterest(cat)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.brand : colors.surface2,
                      borderColor: active ? colors.brand : colors.line,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? '#ffffff' : colors.ink },
                    ]}
                  >
                    {cat}
                  </Text>
                  {active && <Check size={14} color="#ffffff" strokeWidth={3} />}
                </Pressable>
              );
            })}
        </View>

        {/* Suggested Creators */}
        {suggestedCreators.length > 0 && (
          <View style={styles.creatorsSection}>
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              Creators to follow
            </Text>
            {suggestedCreators.map((creator) => {
              const isFollowed = followedIds.has(creator.id);
              return (
                <View
                  key={creator.id}
                  style={[styles.creatorRow, { borderBottomColor: colors.line }]}
                >
                  <Avatar src={creator.avatar} size={44} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={[styles.creatorName, { color: colors.ink }]} numberOfLines={1}>
                        {creator.name}
                      </Text>
                      {creator.verified && <VerifiedBadge size={13} />}
                    </View>
                    <Text style={[styles.creatorHandle, { color: colors.muted }]}>
                      @{creator.username} · {creator.followers} followers
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => toggleFollowCreator(creator.id)}
                    style={[
                      styles.followBtn,
                      {
                        backgroundColor: isFollowed ? colors.surface2 : colors.brand,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.followBtnText,
                        { color: isFollowed ? colors.ink : '#ffffff' },
                      ]}
                    >
                      {isFollowed ? 'Following' : 'Follow'}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Bottom CTA */}
      <View style={[styles.footer, { borderTopColor: colors.line, backgroundColor: colors.bg }]}>
        <Pressable
          onPress={handleFinish}
          style={[styles.ctaBtn, { backgroundColor: colors.brand }]}
        >
          <Text style={styles.ctaText}>
            Start Watching{selectedInterests.length > 0 ? ` (${selectedInterests.length})` : ''}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  stepTag: { fontSize: 13, fontWeight: '700' },
  skipText: { fontSize: 14, fontWeight: '600' },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginTop: 6,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 20,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  creatorsSection: {
    marginTop: 28,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 10,
  },
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  creatorName: { fontSize: 14, fontWeight: '700' },
  creatorHandle: { fontSize: 12, marginTop: 1 },
  followBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 18,
  },
  followBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  ctaBtn: {
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});
