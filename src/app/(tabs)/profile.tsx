import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Dimensions,
  Share,
  Platform,
  StatusBar,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import {
  Grid,
  Repeat2,
  Heart,
  Bookmark,
  Share2,
  Play,
  Menu,
  Plus,
  Link2,
  ChartNoAxesColumn,
  Copy,
  Send,
  Image as ImageIcon,
  FileText,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as Clipboard from 'expo-clipboard';
import { Avatar, VerifiedBadge } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { resolveAsset } from '../../data/assets';
import { formatBackendVideo, removeRegisteredVideo } from '../../data/videos';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp, formatBackendUser } from '../../contexts/AppContext';
import { useUpload } from '../../contexts/UploadContext';
import { api } from '../../services/api/client';
import { userInteractions, mergeVideoLists } from '../../data/userInteractions';
import { getDrafts, PostDraft } from '../../data/drafts';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_SIZE = (SCREEN_WIDTH - 4) / 3;

type ProfileTab = 'videos' | 'reposts' | 'likes' | 'saved';

export default function ProfileScreen() {
  const { colors, isDark } = useTheme();
  const { t } = usePreferences();
  const { user, setUser, signedIn, toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );
  const [profileTab, setProfileTab] = useState<ProfileTab>('videos');
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [userVideos, setUserVideos] = useState<any[]>([]);
  const [repostedVideos, setRepostedVideos] = useState<any[]>([]);
  const [likedVideos, setLikedVideos] = useState<any[]>([]);
  const [savedVideos, setSavedVideos] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<PostDraft[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [loadingTabVideos, setLoadingTabVideos] = useState(false);

  const handle = (user?.username || 'user').replace(/^@+/, '');
  const currentUserId = user?.id;
  const userRef = useRef(user);
  userRef.current = user;

  const refreshProfile = useCallback(() => {
    if (!signedIn) return;
    api.getMe()
      .then((res) => {
        if (res?.user) {
          const formatted = formatBackendUser(res.user);
          const current = userRef.current;
          if (
            current &&
            current.id === formatted.id &&
            current.likes === formatted.likes &&
            current.followers === formatted.followers &&
            current.following === formatted.following &&
            current.avatar === formatted.avatar &&
            current.name === formatted.name &&
            current.bio === formatted.bio &&
            current.website === formatted.website &&
            current.username === formatted.username
          ) {
            return;
          }
          setUser(formatted);
        }
      })
      .catch(() => {});
  }, [signedIn, setUser]);

  const fetchUserVideos = useCallback(() => {
    if (!signedIn || !currentUserId) return;
    setUserVideos((prev) => {
      if (prev.length === 0) setLoadingVideos(true);
      return prev;
    });
    api.getUserVideos(currentUserId)
      .then((data) => {
        if (Array.isArray(data)) {
          data.forEach((v) => {
            formatBackendVideo(v);
          });
          setUserVideos(data);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingVideos(false));
  }, [signedIn, currentUserId]);

  const fetchTabVideos = useCallback(() => {
    if (!signedIn || !currentUserId) return;
    setLoadingTabVideos(true);
    Promise.allSettled([
      api.getUserRepostedVideos(currentUserId).then((data) => {
        if (Array.isArray(data)) {
          data.forEach((v) => formatBackendVideo(v));
          setRepostedVideos(data);
        }
      }),
      api.getUserLikedVideos(currentUserId).then((data) => {
        if (Array.isArray(data)) {
          data.forEach((v) => formatBackendVideo(v));
          setLikedVideos(data);
        }
      }),
      api.getUserSavedVideos(currentUserId).then((data) => {
        if (Array.isArray(data)) {
          data.forEach((v) => formatBackendVideo(v));
          setSavedVideos(data);
        }
      }),
    ]).finally(() => setLoadingTabVideos(false));
  }, [signedIn, currentUserId]);

  const { completedUploadsCount } = useUpload();
  const lastCompletedRef = useRef(completedUploadsCount);

  useEffect(() => {
    if (completedUploadsCount > lastCompletedRef.current) {
      lastCompletedRef.current = completedUploadsCount;
      fetchUserVideos();
      fetchTabVideos();
      refreshProfile();
    }
  }, [completedUploadsCount, fetchUserVideos, fetchTabVideos, refreshProfile]);

  useEffect(() => {
    if (profileTab !== 'videos') {
      fetchTabVideos();
    }
  }, [profileTab, fetchTabVideos]);

  useFocusEffect(
    useCallback(() => {
      fetchUserVideos();
      fetchTabVideos();
      refreshProfile();
      getDrafts().then(setDrafts).catch(() => {});
    }, [fetchUserVideos, fetchTabVideos, refreshProfile])
  );

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refreshProfile(),
        currentUserId
          ? api.getUserVideos(currentUserId).then((data) => {
              if (Array.isArray(data)) {
                data.forEach((v) => formatBackendVideo(v));
                setUserVideos(data);
              }
            })
          : Promise.resolve(),
        fetchTabVideos(),
      ]);
    } catch {}
    setRefreshing(false);
  };

  const formatDuration = (dur: any) => {
    if (dur === undefined || dur === null) return null;
    const num = typeof dur === 'number' ? dur : parseFloat(String(dur));
    if (isNaN(num) || num <= 0) return null;
    const mins = Math.floor(num / 60);
    const secs = Math.floor(num % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const confirmDeleteVideo = (videoId: string) => {
    Alert.alert(
      'Delete Video',
      'Are you sure you want to permanently delete this video? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.deleteVideo(videoId);
              removeRegisteredVideo(videoId);
              setUserVideos((prev) => prev.filter((v) => v.id !== videoId));
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              toast('Video deleted successfully');
            } catch (err: any) {
              Alert.alert('Delete Failed', err.message || 'Could not delete video');
            }
          },
        },
      ]
    );
  };

  const handleVideoLongPress = (v: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      'Manage Video',
      'What would you like to do with this video?',
      [
        {
          text: 'Watch Video',
          onPress: () => {
            formatBackendVideo(v);
            router.push({
              pathname: '/video/[id]',
              params: { id: v.id, userId: user?.id || 'me' },
            } as any);
          },
        },
        {
          text: 'Delete Video',
          style: 'destructive',
          onPress: () => confirmDeleteVideo(v.id),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const myVideos = useMemo(() => {
    if (profileTab === 'videos') {
      return userVideos;
    }
    if (profileTab === 'reposts') {
      return mergeVideoLists(
        Array.from(userInteractions.reposted.values()),
        repostedVideos,
        userInteractions.unreposted
      );
    }
    if (profileTab === 'likes') {
      return mergeVideoLists(
        Array.from(userInteractions.liked.values()),
        likedVideos,
        userInteractions.unliked
      );
    }
    if (profileTab === 'saved') {
      return mergeVideoLists(
        Array.from(userInteractions.saved.values()),
        savedVideos,
        userInteractions.unsaved
      );
    }
    return [];
  }, [profileTab, userVideos, repostedVideos, likedVideos, savedVideos]);

  const handleShare = async () => {
    setShareSheetOpen(false);
    try {
      const shareUrl = `https://www.laughhaus.me/user/${encodeURIComponent(handle)}`;
      await Share.share({
        message: `Check out @${handle} on LaughHaus: ${shareUrl}`,
        url: shareUrl,
      });
    } catch {
      // User cancelled
    }
  };

  const copyProfileLink = async () => {
    const shareUrl = `https://www.laughhaus.me/user/${encodeURIComponent(handle)}`;
    await Clipboard.setStringAsync(shareUrl);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setShareSheetOpen(false);
    toast('Profile link copied to clipboard');
  };

  if (!signedIn) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
        <View
          style={[
            styles.header,
            {
              backgroundColor: colors.bg,
              borderBottomColor: colors.line,
              paddingTop: topPadding + 6,
            },
          ]}
        >
          <Text style={[styles.headerUsername, { color: colors.ink }]}>Profile</Text>
          <Pressable
            onPress={() => router.push('/settings' as any)}
            style={styles.headerBtn}
          >
            <Menu size={22} color={colors.ink} />
          </Pressable>
        </View>

        <View style={styles.guestContainer}>
          <Image
            source={resolveAsset(isDark ? 'logo_white' : 'logo')}
            style={styles.guestLogo}
            contentFit="contain"
          />
          <Text style={[styles.guestTitle, { color: colors.ink }]}>Join LaughHaus</Text>
          <Text style={[styles.guestSubtitle, { color: colors.muted }]}>
            Sign up to create your profile, follow friends, share videos, and track your likes.
          </Text>

          <View style={styles.guestBtnStack}>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onPress={() => router.push('/signup' as any)}
            >
              Sign Up
            </Button>
            <Button
              variant="outline"
              size="lg"
              fullWidth
              onPress={() => router.push('/login' as any)}
            >
              Log In
            </Button>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Top Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.bg,
            borderBottomColor: colors.line,
            paddingTop: topPadding + 6,
          },
        ]}
      >
        {/* Left Spacer to keep title centered */}
        <View style={styles.headerSpacer} />

        {/* Username */}
        <View style={styles.headerCenter}>
          <Text style={[styles.headerUsername, { color: colors.ink }]}>
            @{handle}
          </Text>
          {user.verified && <VerifiedBadge size={14} />}
        </View>

        {/* Hamburger Menu */}
        <Pressable
          onPress={() => router.push('/settings' as any)}
          style={styles.headerBtn}
          hitSlop={8}
          accessibilityLabel="Settings and privacy"
        >
          <Menu size={22} color={colors.ink} strokeWidth={2.2} />
        </Pressable>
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
        {/* Profile Hero Info */}
        <View style={styles.profileHero}>
          {/* Avatar with Story '+' Button */}
          <View style={styles.avatarWrapper}>
            <Avatar src={user.avatar} size={88} />
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                router.push('/create' as any);
              }}
              style={[
                styles.storyAddBtn,
                { backgroundColor: colors.brand, borderColor: colors.bg },
              ]}
              hitSlop={6}
              accessibilityLabel="Add to your story"
            >
              <Plus size={15} color="#ffffff" strokeWidth={3} />
            </Pressable>
          </View>

          {/* User Name & Handle */}
          <Text style={[styles.name, { color: colors.ink }]}>{user.name}</Text>
          <Text style={[styles.handle, { color: colors.muted }]}>@{handle}</Text>

          {/* Stats Row */}
          <View style={styles.statsRow}>
            <Pressable
              onPress={() => router.push('/connections/me/following' as any)}
              style={styles.statCol}
            >
              <Text style={[styles.statValue, { color: colors.ink }]}>
                {user.following}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>
                {t('profile.following')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/connections/me/followers' as any)}
              style={styles.statCol}
            >
              <Text style={[styles.statValue, { color: colors.ink }]}>
                {user.followers}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>
                {t('profile.followers')}
              </Text>
            </Pressable>

            <View style={styles.statCol}>
              <Text style={[styles.statValue, { color: colors.ink }]}>
                {user.likes && user.likes !== '0'
                  ? user.likes
                  : (() => {
                      const totalVidLikes = userVideos.reduce(
                        (sum, v) => sum + (Number(v.likesCount ?? v.likes ?? 0) || 0),
                        0
                      );
                      return totalVidLikes > 0
                        ? totalVidLikes >= 1000
                          ? `${(totalVidLikes / 1000).toFixed(1)}K`
                          : String(totalVidLikes)
                        : '0';
                    })()}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>
                {t('profile.likes')}
              </Text>
            </View>
          </View>

          {/* Action Buttons Row: Edit profile, Studio, Share */}
          <View style={styles.actionsRow}>
            <Button
              variant="secondary"
              size="md"
              onPress={() => router.push('/profile/edit' as any)}
              style={styles.actionBtn}
            >
              Edit profile
            </Button>

            <Button
              variant="secondary"
              size="md"
              onPress={() => router.push('/studio' as any)}
              style={styles.actionBtn}
            >
              <View style={styles.studioBtnContent}>
                <ChartNoAxesColumn size={16} color={colors.ink} strokeWidth={2.2} />
                <Text style={[styles.studioBtnText, { color: colors.ink }]}>Studio</Text>
              </View>
            </Button>

            <Button
              variant="secondary"
              size="md"
              onPress={() => setShareSheetOpen(true)}
              style={styles.shareBtn}
              accessibilityLabel="Share profile"
            >
              <Share2 size={18} color={colors.ink} strokeWidth={2} />
            </Button>
          </View>

          {/* Bio */}
          {user.bio ? (
            <Text style={[styles.bio, { color: colors.ink }]}>
              {user.bio}
            </Text>
          ) : null}

          {/* Website Link */}
          {user.website ? (
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                toast(`Opening ${user.website}`);
              }}
              style={styles.websiteRow}
            >
              <Link2 size={14} color={colors.brand} strokeWidth={2.4} />
              <Text style={[styles.websiteText, { color: colors.brand }]}>
                {user.website}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* 4 Tabs: Grid, Reposts, Liked, Saved */}
        <View style={[styles.tabBar, { borderBottomColor: colors.line }]}>
          {/* Tab 1: Grid (Videos) */}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setProfileTab('videos');
            }}
            style={styles.tabItem}
            accessibilityLabel="Videos"
          >
            <Grid
              size={20}
              color={profileTab === 'videos' ? colors.ink : colors.muted}
              strokeWidth={profileTab === 'videos' ? 2.4 : 1.8}
            />
            {profileTab === 'videos' && (
              <View style={[styles.activeTabIndicator, { backgroundColor: colors.brand }]} />
            )}
          </Pressable>

          {/* Tab 2: Reposts (Repeat2 icon) */}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setProfileTab('reposts');
            }}
            style={styles.tabItem}
            accessibilityLabel="Reposts"
          >
            <Repeat2
              size={22}
              color={profileTab === 'reposts' ? colors.ink : colors.muted}
              strokeWidth={profileTab === 'reposts' ? 2.4 : 1.8}
            />
            {profileTab === 'reposts' && (
              <View style={[styles.activeTabIndicator, { backgroundColor: colors.brand }]} />
            )}
          </Pressable>

          {/* Tab 3: Liked (Heart) */}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setProfileTab('likes');
            }}
            style={styles.tabItem}
            accessibilityLabel="Liked videos"
          >
            <Heart
              size={20}
              color={profileTab === 'likes' ? colors.ink : colors.muted}
              strokeWidth={profileTab === 'likes' ? 2.4 : 1.8}
            />
            {profileTab === 'likes' && (
              <View style={[styles.activeTabIndicator, { backgroundColor: colors.brand }]} />
            )}
          </Pressable>

          {/* Tab 4: Saved (Bookmark) */}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setProfileTab('saved');
            }}
            style={styles.tabItem}
            accessibilityLabel="Saved videos"
          >
            <Bookmark
              size={20}
              color={profileTab === 'saved' ? colors.ink : colors.muted}
              strokeWidth={profileTab === 'saved' ? 2.4 : 1.8}
            />
            {profileTab === 'saved' && (
              <View style={[styles.activeTabIndicator, { backgroundColor: colors.brand }]} />
            )}
          </Pressable>
        </View>

        {/* Video Grid Feed */}
        {(loadingVideos && profileTab === 'videos' && myVideos.length === 0 && drafts.length === 0) ||
        (loadingTabVideos && profileTab !== 'videos' && myVideos.length === 0) ? (
          <View style={[styles.emptyContainer, { minHeight: 200, justifyContent: 'center' }]}>
            <ActivityIndicator size="small" color={colors.brand} />
          </View>
        ) : myVideos.length === 0 && !(profileTab === 'videos' && drafts.length > 0) ? (
          <View style={styles.emptyContainer}>
            {profileTab === 'videos' ? (
              <>
                <Grid size={36} color={colors.muted} />
                <Text style={[styles.emptyTitle, { color: colors.ink }]}>
                  {t('profile.shareFirstVideo')}
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
                  {t('profile.shareFirstVideoDesc')}
                </Text>
                <Button
                  variant="primary"
                  size="sm"
                  onPress={() => router.push('/create' as any)}
                  style={{ marginTop: 14 }}
                >
                  {t('profile.createVideo')}
                </Button>
              </>
            ) : profileTab === 'reposts' ? (
              <>
                <Repeat2 size={36} color={colors.muted} />
                <Text style={[styles.emptyTitle, { color: colors.ink }]}>
                  {t('profile.noReposts')}
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
                  Repost funny moments to share them with your followers.
                </Text>
              </>
            ) : profileTab === 'likes' ? (
              <>
                <Heart size={36} color={colors.muted} />
                <Text style={[styles.emptyTitle, { color: colors.ink }]}>
                  No liked videos yet
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
                  Videos you like will appear here.
                </Text>
              </>
            ) : (
              <>
                <Bookmark size={36} color={colors.muted} />
                <Text style={[styles.emptyTitle, { color: colors.ink }]}>
                  Nothing saved here yet
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
                  Anything you save will show up here so it's easy to find again.
                </Text>
                <Button
                  variant="primary"
                  size="sm"
                  onPress={() => router.push('/(tabs)/discover' as any)}
                  style={{ marginTop: 14 }}
                >
                  Find something fun
                </Button>
              </>
            )}
          </View>
        ) : (
          <View style={styles.gridContainer}>
            {profileTab === 'videos' && drafts.length > 0 && (
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  router.push('/studio' as any);
                }}
                style={[styles.gridCard, { backgroundColor: colors.surface2 }]}
              >
                {drafts[0].thumbnail || (drafts[0].kind === 'photo' && drafts[0].src) ? (
                  <Image
                    source={{ uri: drafts[0].thumbnail || drafts[0].src }}
                    style={styles.gridImage}
                    contentFit="cover"
                  />
                ) : null}
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      backgroundColor: 'rgba(0,0,0,0.48)',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                    },
                  ]}
                >
                  <FileText size={22} color="#ffffff" />
                  <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '800' }}>
                    {t('profile.drafts')}: {drafts.length}
                  </Text>
                </View>
              </Pressable>
            )}
            {myVideos.map((video) => (
              <Pressable
                key={video.id}
                onPress={() => {
                  formatBackendVideo(video);
                  router.push({
                    pathname: '/video/[id]',
                    params: { id: video.id, userId: user?.id || 'me' },
                  } as any);
                }}
                onLongPress={() => handleVideoLongPress(video)}
                style={styles.gridCard}
              >
                <Image
                  source={resolveAsset(video.poster || video.thumbnailUrl)}
                  style={styles.gridImage}
                  contentFit="cover"
                />

                {/* Duration Badge on Top Right */}
                {(() => {
                  const formattedDur = formatDuration(video.duration);
                  if (!formattedDur) return null;
                  return (
                    <View style={styles.durationBadge}>
                      <Text style={styles.durationText}>{formattedDur}</Text>
                    </View>
                  );
                })()}

                {/* Views Count on Bottom Left */}
                <View style={styles.viewsOverlay}>
                  {video.kind === 'photo' ? (
                    <ImageIcon size={10} color="#ffffff" />
                  ) : (
                    <Play size={10} color="#ffffff" fill="#ffffff" />
                  )}
                  <Text style={styles.viewsText}>{video.views}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Share Profile Bottom Sheet */}
      <BottomSheet
        open={shareSheetOpen}
        onClose={() => setShareSheetOpen(false)}
        title="Share profile"
        subtitle={`@${handle}`}
      >
        <View style={styles.shareSheetContent}>
          <Pressable
            onPress={copyProfileLink}
            style={({ pressed }) => [
              styles.shareOption,
              { backgroundColor: colors.surface },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={[styles.shareOptionIcon, { backgroundColor: colors.surface2 }]}>
              <Copy size={20} color={colors.ink} />
            </View>
            <Text style={[styles.shareOptionText, { color: colors.ink }]}>
              Copy link
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setShareSheetOpen(false);
              handleShare();
            }}
            style={({ pressed }) => [
              styles.shareOption,
              { backgroundColor: colors.surface },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={[styles.shareOptionIcon, { backgroundColor: colors.surface2 }]}>
              <Share2 size={20} color={colors.ink} />
            </View>
            <Text style={[styles.shareOptionText, { color: colors.ink }]}>
              Share via other apps
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setShareSheetOpen(false);
              router.push('/(tabs)/inbox' as any);
            }}
            style={({ pressed }) => [
              styles.shareOption,
              { backgroundColor: colors.surface },
              pressed && { opacity: 0.7 },
            ]}
          >
            <View style={[styles.shareOptionIcon, { backgroundColor: colors.surface2 }]}>
              <Send size={20} color={colors.ink} />
            </View>
            <Text style={[styles.shareOptionText, { color: colors.ink }]}>
              Send in direct message
            </Text>
          </Pressable>
        </View>
      </BottomSheet>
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
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerSpacer: {
    width: 34,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerUsername: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerBtn: {
    padding: 6,
    borderRadius: 20,
  },
  profileHero: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 4,
  },
  avatarWrapper: {
    position: 'relative',
  },
  storyAddBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 10,
  },
  handle: {
    fontSize: 13,
    marginTop: 2,
    fontWeight: '500',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 36,
    marginTop: 18,
    marginBottom: 16,
    width: '100%',
  },
  statCol: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 17,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 360,
    marginTop: 4,
  },
  actionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
  },
  studioBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  studioBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  shareBtn: {
    width: 44,
    height: 40,
    paddingHorizontal: 0,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bio: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 14,
    lineHeight: 18,
    maxWidth: 290,
  },
  websiteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  websiteText: {
    fontSize: 13,
    fontWeight: '700',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    marginTop: 20,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    position: 'relative',
  },
  activeTabIndicator: {
    position: 'absolute',
    bottom: -1,
    width: 44,
    height: 2,
    borderRadius: 1,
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
  durationBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  durationText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
  },
  viewsOverlay: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  viewsText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  shareSheetContent: {
    padding: 16,
    gap: 12,
  },
  shareOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
  },
  shareOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareOptionText: {
    fontSize: 15,
    fontWeight: '600',
  },
  guestContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 60,
  },
  guestLogo: {
    width: 80,
    height: 80,
    marginBottom: 20,
  },
  guestTitle: {
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },
  guestSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    marginBottom: 32,
  },
  guestBtnStack: {
    width: '100%',
    gap: 12,
  },
});
