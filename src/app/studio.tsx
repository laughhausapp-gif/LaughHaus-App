import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  TrendingUp,
  Eye,
  Users,
  Heart,
  DollarSign,
  ChevronRight,
  Flame,
} from 'lucide-react-native';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api/client';

export default function CreatorStudioScreen() {
  const { colors } = useTheme();
  const { user: authUser } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [totalViews, setTotalViews] = useState<number>(0);
  const [totalLikes, setTotalLikes] = useState<number>(0);
  const [followers, setFollowers] = useState<number>(0);
  const [estimatedTips, setEstimatedTips] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authUser?.id || authUser.id === 'guest') {
      setLoading(false);
      return;
    }
    let isMounted = true;

    Promise.all([
      api.getUserVideos(authUser.id).catch(() => []),
      api.getUserProfile(authUser.id).catch(() => null),
    ]).then(([videos, profile]) => {
      if (!isMounted) return;
      if (Array.isArray(videos)) {
        let vCount = 0;
        let lCount = 0;
        videos.forEach((v) => {
          const views = typeof v.views === 'number' ? v.views : parseInt(String(v.views || '0').replace(/,/g, ''), 10) || 0;
          const likes = typeof v.likes === 'number' ? v.likes : parseInt(String(v.likes || '0').replace(/,/g, ''), 10) || 0;
          vCount += views;
          lCount += likes;
        });
        setTotalViews(vCount);
        setTotalLikes(lCount);
      }
      if (profile) {
        setFollowers(profile.followersCount ?? (parseInt(String(authUser.followers || '0'), 10) || 0));
        setEstimatedTips((profile.likesCount || 0) * 0.25);
      } else {
        setFollowers(parseInt(String(authUser.followers || '0'), 10) || 0);
      }
      setLoading(false);
    }).catch(() => {
      if (isMounted) setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [authUser]);

  const formatMetric = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return String(num);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Creator Studio</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Analytics Highlights Card */}
        <View style={styles.section}>
          <View style={[styles.statsCard, { backgroundColor: colors.surface }]}>
            <View style={styles.statsCardHeader}>
              <View>
                <Text style={[styles.cardTitle, { color: colors.ink }]}>30-Day Performance</Text>
                <Text style={[styles.cardSubtitle, { color: colors.muted }]}>
                  Updated live
                </Text>
              </View>
              <View style={[styles.trendingPill, { backgroundColor: colors.surface2 }]}>
                <TrendingUp size={14} color={colors.brand} />
                <Text style={[styles.trendingText, { color: colors.brand }]}>+28.4%</Text>
              </View>
            </View>

            {loading ? (
              <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.brand} />
              </View>
            ) : (
              <View style={styles.metricGrid}>
                <View style={[styles.metricBox, { backgroundColor: colors.surface2 }]}>
                  <Eye size={18} color={colors.brand} />
                  <Text style={[styles.metricValue, { color: colors.ink }]}>{formatMetric(totalViews)}</Text>
                  <Text style={[styles.metricLabel, { color: colors.muted }]}>Video views</Text>
                </View>

                <View style={[styles.metricBox, { backgroundColor: colors.surface2 }]}>
                  <Heart size={18} color="#ff3045" />
                  <Text style={[styles.metricValue, { color: colors.ink }]}>{formatMetric(totalLikes)}</Text>
                  <Text style={[styles.metricLabel, { color: colors.muted }]}>Likes</Text>
                </View>

                <View style={[styles.metricBox, { backgroundColor: colors.surface2 }]}>
                  <Users size={18} color="#3b82f6" />
                  <Text style={[styles.metricValue, { color: colors.ink }]}>+{formatMetric(followers)}</Text>
                  <Text style={[styles.metricLabel, { color: colors.muted }]}>Net followers</Text>
                </View>

                <View style={[styles.metricBox, { backgroundColor: colors.surface2 }]}>
                  <DollarSign size={18} color="#22c55e" />
                  <Text style={[styles.metricValue, { color: colors.ink }]}>${estimatedTips.toFixed(2)}</Text>
                  <Text style={[styles.metricLabel, { color: colors.muted }]}>Estimated tips</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Creator Tools List */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>Creator Tools</Text>
          <View style={[styles.toolsCard, { backgroundColor: colors.surface }]}>
            <Pressable
              onPress={() => router.push('/live' as any)}
              style={[styles.toolRow, { borderBottomColor: colors.line }]}
            >
              <View style={styles.toolRowLeft}>
                <Flame size={20} color={colors.brand} />
                <View>
                  <Text style={[styles.toolTitle, { color: colors.ink }]}>Go LIVE</Text>
                  <Text style={[styles.toolDesc, { color: colors.muted }]}>
                    Broadcast in real time and interact with fans
                  </Text>
                </View>
              </View>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>

            <Pressable
              onPress={() => router.push('/create' as any)}
              style={styles.toolRow}
            >
              <View style={styles.toolRowLeft}>
                <TrendingUp size={20} color={colors.ink} />
                <View>
                  <Text style={[styles.toolTitle, { color: colors.ink }]}>Inspiration & Trends</Text>
                  <Text style={[styles.toolDesc, { color: colors.muted }]}>
                    Explore high-engagement sounds and formats
                  </Text>
                </View>
              </View>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>
          </View>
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
    fontSize: 17,
    fontWeight: '700',
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statsCard: {
    borderRadius: 20,
    padding: 16,
  },
  statsCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  trendingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  trendingText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricBox: {
    width: '48%',
    padding: 14,
    borderRadius: 14,
    gap: 6,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  metricLabel: {
    fontSize: 11,
  },
  toolsCard: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toolRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  toolTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  toolDesc: {
    fontSize: 12,
    marginTop: 2,
  },
});
