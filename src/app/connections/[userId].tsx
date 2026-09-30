import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Platform,
  StatusBar,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { ArrowLeft, Search, UserPlus, UserCheck, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Avatar, VerifiedBadge } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api/client';

type ConnectionTab = 'following' | 'followers';

export default function ConnectionsScreen() {
  const params = useLocalSearchParams<{ userId: string; type?: string }>();
  const { colors } = useTheme();
  const { user: currentUser, signedIn, guard, toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const rawUserId = params.userId || 'me';
  const isMe = rawUserId === 'me' || rawUserId === currentUser?.id;
  const targetUserId = isMe ? currentUser?.id : rawUserId;

  const initialTab: ConnectionTab =
    params.type === 'following' ? 'following' : 'followers';

  const [activeTab, setActiveTab] = useState<ConnectionTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [profile, setProfile] = useState<any>(null);

  const [followers, setFollowers] = useState<any[]>([]);
  const [following, setFollowing] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Fetch target profile info
  useEffect(() => {
    if (!targetUserId) return;
    if (isMe) {
      setProfile(currentUser);
    } else {
      api.getUserProfile(targetUserId)
        .then(setProfile)
        .catch(() => {});
    }
  }, [targetUserId, isMe, currentUser]);

  const loadData = useCallback(async () => {
    if (!targetUserId) return;
    try {
      const [followersList, followingList] = await Promise.all([
        api.getFollowers(targetUserId).catch(() => []),
        api.getFollowing(targetUserId).catch(() => []),
      ]);
      setFollowers(Array.isArray(followersList) ? followersList : []);
      setFollowing(Array.isArray(followingList) ? followingList : []);
    } catch (err) {
      console.warn('Failed loading connections:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [targetUserId]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleToggleFollow = (item: any) => {
    guard(() => {
      const willFollow = !item.isFollowing;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

      // Optimistically update both lists
      const updateList = (list: any[]) =>
        list.map((u) =>
          u.id === item.id ? { ...u, isFollowing: willFollow } : u
        );

      setFollowers(updateList);
      setFollowing(updateList);

      toast(willFollow ? `Following @${item.username}` : `Unfollowed @${item.username}`);

      api.toggleFollow(item.id).catch(() => {
        // Rollback on failure
        const rollbackList = (list: any[]) =>
          list.map((u) =>
            u.id === item.id ? { ...u, isFollowing: !willFollow } : u
          );
        setFollowers(rollbackList);
        setFollowing(rollbackList);
      });
    });
  };

  const currentList = activeTab === 'following' ? following : followers;

  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return currentList;
    const q = searchQuery.trim().toLowerCase().replace(/^@+/, '');
    return currentList.filter(
      (u) =>
        u.username?.toLowerCase().includes(q) ||
        u.name?.toLowerCase().includes(q)
    );
  }, [currentList, searchQuery]);

  const usernameTitle = isMe
    ? currentUser?.username
    : profile?.username || 'user';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      <StatusBar barStyle={colors.ink === '#FFFFFF' ? 'light-content' : 'dark-content'} />

      {/* Header */}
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
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <View style={styles.headerTitleBox}>
          <Text style={[styles.headerTitle, { color: colors.ink }]} numberOfLines={1}>
            @{usernameTitle}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      {/* Tabs Row */}
      <View style={[styles.tabsRow, { borderBottomColor: colors.line }]}>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setActiveTab('following');
          }}
          style={[
            styles.tabItem,
            activeTab === 'following' && [styles.tabItemActive, { borderBottomColor: colors.brand }],
          ]}
        >
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'following' ? colors.ink : colors.muted },
              activeTab === 'following' && { fontWeight: '700' },
            ]}
          >
            Following ({following.length})
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setActiveTab('followers');
          }}
          style={[
            styles.tabItem,
            activeTab === 'followers' && [styles.tabItemActive, { borderBottomColor: colors.brand }],
          ]}
        >
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'followers' ? colors.ink : colors.muted },
              activeTab === 'followers' && { fontWeight: '700' },
            ]}
          >
            Followers ({followers.length})
          </Text>
        </Pressable>
      </View>

      {/* Search Input Bar */}
      <View style={[styles.searchBox, { backgroundColor: colors.surface2, borderColor: colors.line }]}>
        <Search size={16} color={colors.muted} />
        <TextInput
          placeholder="Search by name or @username..."
          placeholderTextColor={colors.muted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={[styles.searchInput, { color: colors.ink }]}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
            <X size={16} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {/* Content List */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.brand} />
        </View>
      ) : (
        <FlatList
          data={filteredList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingVertical: 6, flexGrow: 1 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
          }
          renderItem={({ item }) => {
            const isCurrentUser = item.id === currentUser?.id;
            return (
              <Pressable
                onPress={() => {
                  if (isCurrentUser) {
                    router.push('/(tabs)/profile');
                  } else {
                    router.push(`/user/${item.id}`);
                  }
                }}
                style={({ pressed }) => [
                  styles.userRow,
                  { borderBottomColor: colors.line },
                  pressed && { backgroundColor: colors.surface2 },
                ]}
              >
                <Avatar src={item.avatar} size={48} />
                <View style={styles.userMeta}>
                  <View style={styles.userNameRow}>
                    <Text style={[styles.userName, { color: colors.ink }]} numberOfLines={1}>
                      {item.name || item.username}
                    </Text>
                    {item.verified && <VerifiedBadge size={14} />}
                  </View>
                  <Text style={[styles.userHandle, { color: colors.muted }]} numberOfLines={1}>
                    @{item.username}
                  </Text>
                  {item.bio ? (
                    <Text style={[styles.userBio, { color: colors.muted }]} numberOfLines={1}>
                      {item.bio}
                    </Text>
                  ) : null}
                </View>

                {/* Follow Button */}
                {!isCurrentUser && signedIn && (
                  <Button
                    variant={item.isFollowing ? 'secondary' : 'primary'}
                    size="sm"
                    onPress={() => handleToggleFollow(item)}
                    style={styles.followBtn}
                  >
                    {item.isFollowing ? 'Following' : 'Follow'}
                  </Button>
                )}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={[styles.emptyIconBox, { backgroundColor: colors.surface2 }]}>
                {activeTab === 'following' ? (
                  <UserCheck size={36} color={colors.muted} />
                ) : (
                  <UserPlus size={36} color={colors.muted} />
                )}
              </View>
              <Text style={[styles.emptyTitle, { color: colors.ink }]}>
                {searchQuery
                  ? 'No users match your search'
                  : activeTab === 'following'
                  ? isMe
                    ? 'You are not following anyone yet'
                    : 'Not following anyone yet'
                  : isMe
                  ? 'No followers yet'
                  : 'No followers yet'}
              </Text>
              <Text style={[styles.emptyDesc, { color: colors.muted }]}>
                {searchQuery
                  ? 'Try searching with a different username or name.'
                  : activeTab === 'following'
                  ? 'Find creators in Discover to follow and see their videos in your Following feed.'
                  : 'Share your videos and profile to connect with comedy fans!'}
              </Text>
            </View>
          }
        />
      )}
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
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleBox: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: {
    borderBottomWidth: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginVertical: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  userMeta: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
  },
  userHandle: {
    fontSize: 13,
    marginTop: 2,
  },
  userBio: {
    fontSize: 12,
    marginTop: 3,
  },
  followBtn: {
    minWidth: 88,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 32,
  },
  emptyIconBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
