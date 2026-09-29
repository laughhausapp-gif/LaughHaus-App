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
import { ArrowLeft, Share2, Play, Grid } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Avatar, VerifiedBadge } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { getUser } from '../../data/users';
import { resolveAsset } from '../../data/assets';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api/client';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_SIZE = (SCREEN_WIDTH - 4) / 3;

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = getUser(id ?? '');
  const { colors } = useTheme();
  const { guard, toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );
  const [isFollowing, setIsFollowing] = useState(user.isFollowing ?? false);
  const [fetchedVideos, setFetchedVideos] = useState<any[]>([]);

  React.useEffect(() => {
    if (!user?.id) return;
    api.getUserVideos(user.id)
      .then((data) => {
        if (Array.isArray(data)) {
          setFetchedVideos(data);
        }
      })
      .catch(() => {});
  }, [user?.id]);

  const displayVideos = fetchedVideos;

  const toggleFollow = () => {
    guard(() => {
      setIsFollowing((prev) => {
        const next = !prev;
        toast(next ? `Following @${user.username}` : `Unfollowed @${user.username}`);
        return next;
      });
      api.toggleFollow(user.id).catch(() => {});
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <View style={styles.usernameRow}>
          <Text style={[styles.headerUsername, { color: colors.ink }]}>@{user.username}</Text>
          {user.verified && <VerifiedBadge size={14} />}
        </View>
        <Pressable
          onPress={() => toast('Profile link copied')}
          style={styles.backBtn}
          hitSlop={12}
        >
          <Share2 size={20} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Profile Card */}
        <View style={styles.profileHero}>
          <Avatar src={user.avatar} size={88} ring={user.hasStory ? 'story' : 'none'} />
          <Text style={[styles.name, { color: colors.ink }]}>{user.name}</Text>
          <Text style={[styles.bio, { color: colors.muted }]}>{user.bio}</Text>

          {/* Stats */}
          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Text style={[styles.statValue, { color: colors.ink }]}>{user.following}</Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>Following</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.line }]} />
            <View style={styles.statCol}>
              <Text style={[styles.statValue, { color: colors.ink }]}>{user.followers}</Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>Followers</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.line }]} />
            <View style={styles.statCol}>
              <Text style={[styles.statValue, { color: colors.ink }]}>{user.likes}</Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>Likes</Text>
            </View>
          </View>

          {/* Follow and Message Buttons */}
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
              onPress={() => router.push('/messages/c1' as any)}
              style={{ flex: 1 }}
            >
              Message
            </Button>
          </View>
        </View>

        {/* Tab & Grid */}
        <View style={[styles.tabBar, { borderBottomColor: colors.line }]}>
          <View style={[styles.tabItemActive, { borderBottomColor: colors.brand }]}>
            <Grid size={20} color={colors.brand} />
          </View>
        </View>

        {displayVideos.length > 0 ? (
          <View style={styles.gridContainer}>
            {displayVideos.map((video) => (
              <Pressable
                key={video.id}
                onPress={() => router.push(`/video/${video.id}` as any)}
                style={styles.gridCard}
              >
                <Image
                  source={resolveAsset(video.poster || video.thumbnailUrl)}
                  style={styles.gridImage}
                  contentFit="cover"
                />
                <View style={styles.gridOverlay}>
                  <Play size={11} color="#ffffff" fill="#ffffff" />
                  <Text style={styles.gridViews}>{video.views || '0'}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 32 }}>
            <Text style={{ color: colors.muted, fontSize: 15, fontWeight: '600', textAlign: 'center' }}>
              No videos posted yet
            </Text>
          </View>
        )}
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
