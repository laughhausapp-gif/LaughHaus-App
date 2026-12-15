import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Dimensions,
  Platform,
  StatusBar,
  Linking,
  Share,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import { ArrowLeft, Share2, Play, Grid, Repeat2, Globe, ExternalLink, Image as ImageIcon, ShieldAlert } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import { recordBlockedUser } from '../../data/userInteractions';
import { Avatar, VerifiedBadge } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { ReportSheet } from '../../components/feed/ReportSheet';
import { getUser } from '../../data/users';
import { resolveAsset } from '../../data/assets';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api/client';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_SIZE = (SCREEN_WIDTH - 4) / 3;

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fallbackUser = getUser(id ?? '');
  const { colors } = useTheme();
  const { user: currentUser, guard, toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [liveUser, setLiveUser] = useState<any>(null);
  const [isFollowing, setIsFollowing] = useState<boolean>(fallbackUser.isFollowing ?? false);
  const [followersCount, setFollowersCount] = useState<number>(
    parseInt(String(fallbackUser.followers || '0'), 10) || 0
  );
  const [followingCount, setFollowingCount] = useState<number>(
    parseInt(String(fallbackUser.following || '0'), 10) || 0
  );
  const [likesCount, setLikesCount] = useState<number>(
    parseInt(String(fallbackUser.likes || '0'), 10) || 0
  );
  const [fetchedVideos, setFetchedVideos] = useState<any[]>([]);
  const [repostedVideos, setRepostedVideos] = useState<any[]>([]);
  const [profileTab, setProfileTab] = useState<'videos' | 'reposts'>('videos');
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [reportSheetOpen, setReportSheetOpen] = useState(false);

  // Fetch full live profile from backend (including bio, website, counts, isFollowing)
  useEffect(() => {
    if (!id) return;
    api.getUserProfile(id)
      .then((profile: any) => {
        if (profile) {
          setLiveUser(profile);
          setIsFollowing(Boolean(profile.isFollowing));
          setFollowersCount(profile.followersCount ?? 0);
          setFollowingCount(profile.followingCount ?? 0);
          setLikesCount(profile.likesCount ?? 0);
        }
      })
      .catch((err: any) => {
        console.warn('Could not load user profile from backend:', err);
      });
  }, [id]);

  // Fetch user's videos & reposted videos
  useEffect(() => {
    const targetId = liveUser?.id || id;
    if (!targetId) return;
    setLoadingVideos(true);
    Promise.all([
      api.getUserVideos(targetId).catch(() => []),
      api.getUserRepostedVideos(targetId).catch(() => []),
    ])
      .then(([vids, reposts]) => {
        if (Array.isArray(vids)) setFetchedVideos(vids);
        if (Array.isArray(reposts)) setRepostedVideos(reposts);
      })
      .finally(() => setLoadingVideos(false));
  }, [liveUser?.id, id]);

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    const targetId = liveUser?.id || id;
    if (!targetId) return;
    setRefreshing(true);
    try {
      await Promise.all([
        api.getUserProfile(id).then((profile: any) => {
          if (profile) {
            setLiveUser(profile);
            setIsFollowing(Boolean(profile.isFollowing));
            setFollowersCount(profile.followersCount ?? 0);
            setFollowingCount(profile.followingCount ?? 0);
            setLikesCount(profile.likesCount ?? 0);
          }
        }),
        api.getUserVideos(targetId).then((data) => {
          if (Array.isArray(data)) {
            setFetchedVideos(data);
          }
        }),
        api.getUserRepostedVideos(targetId).then((data) => {
          if (Array.isArray(data)) {
            setRepostedVideos(data);
          }
        }),
      ]);
    } catch {}
    setRefreshing(false);
  };

  const displayUser = {
    id: liveUser?.id || fallbackUser.id || id,
    name: liveUser?.name || fallbackUser.name || 'User',
    username: (liveUser?.username || fallbackUser.username || 'user').replace(/^@+/, ''),
    avatar: liveUser?.avatar || fallbackUser.avatar,
    bio: liveUser?.bio !== undefined ? liveUser.bio : fallbackUser.bio,
    website: liveUser?.website || '',
    verified: Boolean(liveUser?.verified ?? fallbackUser.verified),
    hasStory: Boolean(fallbackUser.hasStory),
  };

  const isMe = currentUser?.id && displayUser.id === currentUser.id;

  const toggleFollow = () => {
    guard(() => {
      const willFollow = !isFollowing;
      setIsFollowing(willFollow);
      // Immediately update follower count optimistically
      setFollowersCount((prev) => (willFollow ? prev + 1 : Math.max(0, prev - 1)));
      toast(willFollow ? `Following @${displayUser.username}` : `Unfollowed @${displayUser.username}`);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

      api.toggleFollow(displayUser.id)
        .then((res: any) => {
          if (res?.followersCount !== undefined) {
            setFollowersCount(res.followersCount);
          }
          if (res?.following !== undefined) {
            setIsFollowing(Boolean(res.following));
          }
        })
        .catch(() => {
          // Rollback on network failure
          setIsFollowing(!willFollow);
          setFollowersCount((prev) => (willFollow ? Math.max(0, prev - 1) : prev + 1));
          toast('Failed to update follow status');
        });
    });
  };

  const openWebsite = () => {
    if (!displayUser.website) return;
    const url = displayUser.website.startsWith('http')
      ? displayUser.website
      : `https://${displayUser.website}`;
    Linking.openURL(url).catch(() => toast('Could not open link'));
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      <StatusBar barStyle={colors.ink === '#FFFFFF' ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <View style={styles.usernameRow}>
          <Text style={[styles.headerUsername, { color: colors.ink }]}>@{displayUser.username}</Text>
          {displayUser.verified && <VerifiedBadge size={14} />}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {!isMe && (
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                Alert.alert(
                  `Safety options for @${displayUser.username}`,
                  'Report or block this account if they post objectionable or abusive content.',
                  [
                    {
                      text: 'Report User',
                      onPress: () => {
                        setReportSheetOpen(true);
                      },
                    },
                    {
                      text: 'Block User',
                      style: 'destructive',
                      onPress: () => {
                        recordBlockedUser(displayUser.id);
                        api.blockUser(displayUser.id, 'Blocked from user profile').catch(() => {});
                        toast('User blocked. Their content has been removed and our team notified.');
                        router.back();
                      },
                    },
                    { text: 'Cancel', style: 'cancel' },
                  ]
                );
              }}
              style={styles.backBtn}
              hitSlop={10}
              accessibilityLabel="Report or block user"
            >
              <ShieldAlert size={20} color={colors.brand} />
            </Pressable>
          )}
          <Pressable
            onPress={async () => {
              const profileUrl = `https://www.laughhaus.me/user/${encodeURIComponent(displayUser.username)}`;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              await Clipboard.setStringAsync(profileUrl).catch(() => {});
              try {
                await Share.share({
                  message: `Check out @${displayUser.username} on LaughHaus: ${profileUrl}`,
                  url: profileUrl,
                });
              } catch {
                toast('Profile link copied');
              }
            }}
            style={styles.backBtn}
            hitSlop={12}
          >
            <Share2 size={20} color={colors.ink} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brand}
            colors={[colors.brand]}
          />
        }
      >
        {/* Profile Card */}
        <View style={styles.profileHero}>
          <Avatar src={displayUser.avatar} size={88} ring={displayUser.hasStory ? 'story' : 'none'} />
          <Text style={[styles.name, { color: colors.ink }]}>{displayUser.name}</Text>

          {/* Bio (Visible to other users!) */}
          {displayUser.bio ? (
            <Text style={[styles.bio, { color: colors.muted }]}>{displayUser.bio}</Text>
          ) : null}

          {/* Website Link (Visible and clickable!) */}
          {displayUser.website ? (
            <Pressable onPress={openWebsite} style={styles.websiteBox} hitSlop={8}>
              <Globe size={13} color={colors.brand} />
              <Text style={[styles.websiteText, { color: colors.brand }]} numberOfLines={1}>
                {displayUser.website.replace(/^https?:\/\//, '')}
              </Text>
              <ExternalLink size={11} color={colors.brand} />
            </Pressable>
          ) : null}

          {/* Stats: Following and Followers are fully clickable! */}
          <View style={styles.statsRow}>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/connections/[userId]/[type]',
                  params: { userId: displayUser.id, type: 'following' },
                })
              }
              style={styles.statCol}
            >
              <Text style={[styles.statValue, { color: colors.ink }]}>{followingCount}</Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>Following</Text>
            </Pressable>

            <View style={[styles.statDivider, { backgroundColor: colors.line }]} />

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/connections/[userId]/[type]',
                  params: { userId: displayUser.id, type: 'followers' },
                })
              }
              style={styles.statCol}
            >
              <Text style={[styles.statValue, { color: colors.ink }]}>{followersCount}</Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>Followers</Text>
            </Pressable>

            <View style={[styles.statDivider, { backgroundColor: colors.line }]} />

            <View style={styles.statCol}>
              <Text style={[styles.statValue, { color: colors.ink }]}>{likesCount}</Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>Likes</Text>
            </View>
          </View>

          {/* Follow and Message Buttons */}
          {!isMe && (
            <View style={styles.actionsRow}>
              <Button
                variant={isFollowing ? 'secondary' : 'primary'}
                size="md"
                onPress={toggleFollow}
                style={{ flex: 2 }}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </Button>
              <Button
                variant="outline"
                size="md"
                onPress={() =>
                  router.push({
                    pathname: '/messages/[id]',
                    params: {
                      id: displayUser.id,
                      targetUserId: displayUser.id,
                      targetUserName: displayUser.name || displayUser.username,
                      targetUserAvatar: displayUser.avatar,
                    },
                  })
                }
                style={{ flex: 1 }}
              >
                Message
              </Button>
            </View>
          )}
        </View>

        {/* Tabs: Videos & Reposts */}
        <View style={[styles.tabBar, { borderBottomColor: colors.line }]}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setProfileTab('videos');
            }}
            style={[
              styles.tabItemActive,
              {
                borderBottomColor: profileTab === 'videos' ? colors.brand : 'transparent',
              },
            ]}
          >
            <Grid size={20} color={profileTab === 'videos' ? colors.brand : colors.muted} />
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setProfileTab('reposts');
            }}
            style={[
              styles.tabItemActive,
              {
                borderBottomColor: profileTab === 'reposts' ? colors.brand : 'transparent',
              },
            ]}
          >
            <Repeat2 size={22} color={profileTab === 'reposts' ? colors.brand : colors.muted} />
          </Pressable>
        </View>

        {(() => {
          const displayedVideos = profileTab === 'videos' ? fetchedVideos : repostedVideos;
          if (loadingVideos && displayedVideos.length === 0) {
            return (
              <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.brand} />
              </View>
            );
          }
          if (displayedVideos.length > 0) {
            return (
              <View style={styles.gridContainer}>
                {displayedVideos.map((video) => (
                  <Pressable
                    key={video.id}
                    onPress={() =>
                      router.push({
                        pathname: '/video/[id]',
                        params: {
                          id: video.id,
                          userId: profileTab === 'videos' ? (liveUser?.id || id) : (video.userId || video.user?.id || ''),
                        },
                      } as any)
                    }
                    style={styles.gridCard}
                  >
                    <Image
                      source={resolveAsset(video.poster || video.thumbnailUrl)}
                      style={styles.gridImage}
                      contentFit="cover"
                    />
                    <View style={styles.gridOverlay}>
                      {video.kind === 'photo' ? (
                        <ImageIcon size={11} color="#ffffff" />
                      ) : (
                        <Play size={11} color="#ffffff" fill="#ffffff" />
                      )}
                      <Text style={styles.gridViews}>{video.views || video.viewsCount || '0'}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            );
          }
          return (
            <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 32 }}>
              <Text style={{ color: colors.muted, fontSize: 15, fontWeight: '600', textAlign: 'center' }}>
                {profileTab === 'videos' ? 'No videos posted yet' : 'No reposted videos yet'}
              </Text>
            </View>
          );
        })()}
      </ScrollView>

      <ReportSheet
        open={reportSheetOpen}
        onClose={() => setReportSheetOpen(false)}
        title={`Report @${displayUser.username}`}
        onSelectReason={(reason) => {
          api
            .reportContent({
              targetUserId: displayUser.id,
              reason,
            })
            .catch(() => {});
          toast('User reported. Our team has been notified and will review within 24 hours.');
        }}
      />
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
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerUsername: {
    fontSize: 16,
    fontWeight: '700',
  },
  profileHero: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  name: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 10,
  },
  bio: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    maxWidth: 280,
  },
  websiteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  websiteText: {
    fontSize: 13,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 18,
    width: '100%',
  },
  statCol: {
    alignItems: 'center',
    flex: 1,
    paddingVertical: 4,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 24,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    paddingHorizontal: 10,
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    marginTop: 8,
  },
  tabItemActive: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
    paddingTop: 2,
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
