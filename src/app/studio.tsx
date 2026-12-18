import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import {
  TrendingUp,
  Eye,
  Users,
  Heart,
  Video as VideoIcon,
  ChevronRight,
  FileText,
  Trash2,
  Image as ImageIcon,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api/client';
import { SettingsHeader } from '../components/settings/SettingsHeader';
import { getDrafts, deleteDraft, PostDraft } from '../data/drafts';

export default function CreatorStudioScreen() {
  const { colors } = useTheme();
  const { user: authUser, toast } = useApp();

  const [totalViews, setTotalViews] = useState<number>(0);
  const [totalLikes, setTotalLikes] = useState<number>(0);
  const [followers, setFollowers] = useState<number>(0);
  const [totalUploads, setTotalUploads] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState<PostDraft[]>([]);

  const loadDrafts = useCallback(() => {
    getDrafts()
      .then((list) => setDrafts(list))
      .catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDrafts();
    }, [loadDrafts])
  );

  const openDraft = (draft: PostDraft) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push({
      pathname: '/post',
      params: {
        draftId: draft.id,
        src: draft.src,
        thumbnail: draft.thumbnail || '',
        kind: draft.kind,
        filter: draft.edit?.filter || 'Original',
        effect: draft.edit?.effect || 'none',
        trim: draft.edit?.trim ? JSON.stringify(draft.edit.trim) : undefined,
        texts: draft.edit?.texts ? JSON.stringify(draft.edit.texts) : undefined,
        adjustments: draft.edit?.adjustments ? JSON.stringify(draft.edit.adjustments) : undefined,
        aspectRatio: draft.edit?.aspectRatio,
        soundId: draft.edit?.soundId,
        soundTitle: draft.edit?.soundTitle,
        soundAuthor: draft.edit?.soundAuthor,
      },
    } as any);
  };

  const confirmDeleteDraft = (draft: PostDraft) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      'Delete draft?',
      'This draft will be permanently removed from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteDraft(draft.id);
            setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
            toast('Draft deleted');
          },
        },
      ]
    );
  };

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
        setTotalUploads(videos.length);
      }
      if (profile) {
        setFollowers(profile.followersCount ?? (parseInt(String(authUser.followers || '0'), 10) || 0));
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
      <SettingsHeader title="Creator Studio" onBack={() => router.back()} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Saved Drafts Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>
            Drafts ({drafts.length})
          </Text>
          {drafts.length === 0 ? (
            <View style={[styles.emptyDraftCard, { backgroundColor: colors.surface }]}>
              <FileText size={22} color={colors.muted} />
              <Text style={[styles.emptyDraftText, { color: colors.muted }]}>
                No saved drafts yet. Tap "Save Draft" when creating a post to continue later.
              </Text>
            </View>
          ) : (
            <View style={[styles.toolsCard, { backgroundColor: colors.surface }]}>
              {drafts.map((draft, idx) => (
                <Pressable
                  key={draft.id}
                  onPress={() => openDraft(draft)}
                  style={[
                    styles.draftRow,
                    { borderBottomColor: colors.line },
                    idx === drafts.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={[styles.draftThumb, { backgroundColor: colors.surface2 }]}>
                    {draft.thumbnail || (draft.kind === 'photo' && draft.src) ? (
                      <Image
                        source={{ uri: draft.thumbnail || draft.src }}
                        style={styles.draftThumbImg}
                        contentFit="cover"
                      />
                    ) : draft.kind === 'photo' ? (
                      <ImageIcon size={20} color={colors.muted} />
                    ) : (
                      <VideoIcon size={20} color={colors.muted} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.toolTitle, { color: colors.ink }]} numberOfLines={1}>
                      {draft.caption?.trim() || 'Untitled draft'}
                    </Text>
                    <Text style={[styles.toolDesc, { color: colors.muted }]}>
                      {draft.kind === 'photo' ? 'Photo' : 'Video'} · Saved{' '}
                      {new Date(draft.updatedAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <View
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 12,
                      backgroundColor: colors.brand,
                    }}
                  >
                    <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>
                      Continue
                    </Text>
                  </View>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      confirmDeleteDraft(draft);
                    }}
                    hitSlop={10}
                    style={{ padding: 8 }}
                  >
                    <Trash2 size={18} color="#ef4444" />
                  </Pressable>
                </Pressable>
              ))}
            </View>
          )}
        </View>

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
                  <VideoIcon size={18} color="#10b981" />
                  <Text style={[styles.metricValue, { color: colors.ink }]}>{totalUploads}</Text>
                  <Text style={[styles.metricLabel, { color: colors.muted }]}>Videos posted</Text>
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
  emptyDraftCard: {
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyDraftText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  draftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  draftThumb: {
    width: 48,
    height: 60,
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftThumbImg: {
    width: '100%',
    height: '100%',
  },
});
