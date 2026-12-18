import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  FlatList,
  Platform,
  StatusBar,
  RefreshControl,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import {
  Heart,
  MessageCircle,
  UserPlus,
  AtSign,
  Repeat2,
  Sparkles,
  Radio,
  Bell,
  SquarePen,
  CheckCheck,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';
import { api } from '../../services/api/client';

function formatActivityTimestamp(time?: string): string {
  if (!time) return 'Just now';
  const date = new Date(time);
  if (isNaN(date.getTime())) return String(time);

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (60 * 1000));

  const timePart = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  // Today
  const isToday = now.toDateString() === date.toDateString();
  if (isToday) {
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago · ${timePart}`;
    return `Today at ${timePart}`;
  }

  // Yesterday
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (yesterday.toDateString() === date.toDateString()) {
    return `Yesterday at ${timePart}`;
  }

  // Older
  const datePart = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${datePart} at ${timePart}`;
}

export default function InboxScreen() {
  const { colors } = useTheme();
  const { t } = usePreferences();
  const { signedIn, guard, toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [tab, setTab] = useState<'messages' | 'activity'>('messages');
  const [conversations, setConversations] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    if (!signedIn) return;
    try {
      const [convosRes, notifsRes] = await Promise.all([
        api.getConversations().catch(() => []),
        api.getNotifications().catch(() => []),
      ]);
      setConversations(Array.isArray(convosRes) ? convosRes : []);
      setActivities(Array.isArray(notifsRes) ? notifsRes : []);
    } catch (err) {
      console.warn('Error loading inbox data:', err);
    } finally {
      setRefreshing(false);
    }
  }, [signedIn]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleMarkAllRead = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setActivities((prev) => prev.map((a) => ({ ...a, read: true, unread: false })));
    toast('All activities marked as read');
    try {
      await api.markNotificationsRead();
    } catch {}
  };

  const handleActivityPress = (item: any) => {
    if (!item.read) {
      setActivities((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, read: true, unread: false } : a))
      );
      api.markNotificationRead(item.id).catch(() => {});
    }

    if (item.type === 'follow' && item.actor?.id) {
      router.push(`/user/${item.actor.id}`);
    } else if (item.videoId) {
      router.push(`/video/${item.videoId}`);
    } else if (item.actor?.id) {
      router.push(`/user/${item.actor.id}`);
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'like':
        return <Heart size={12} color="#ffffff" fill="#ffffff" />;
      case 'comment':
        return <MessageCircle size={12} color="#ffffff" fill="#ffffff" />;
      case 'follow':
        return <UserPlus size={12} color="#ffffff" />;
      case 'mention':
        return <AtSign size={12} color="#ffffff" />;
      case 'repost':
        return <Repeat2 size={12} color="#ffffff" />;
      case 'challenge':
        return <Sparkles size={12} color="#ffffff" />;
      case 'live':
        return <Radio size={12} color="#ffffff" />;
      default:
        return <Bell size={12} color="#ffffff" />;
    }
  };

  const getActivityBadgeColor = (type: string) => {
    switch (type) {
      case 'like':
        return '#ff3045';
      case 'comment':
        return '#3b82f6';
      case 'follow':
        return colors.brand;
      case 'mention':
        return '#a855f7';
      default:
        return colors.accent;
    }
  };

  const unreadCount = activities.filter((a) => !a.read).length;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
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
        <Text style={[styles.headerTitle, { color: colors.ink }]}>{t('inbox.title') || 'Inbox'}</Text>
        <View style={styles.headerActions}>
          {tab === 'activity' ? (
            <Pressable
              onPress={handleMarkAllRead}
              disabled={activities.length === 0}
              style={[styles.markAllBtn, activities.length === 0 && { opacity: 0.5 }]}
            >
              <CheckCheck size={18} color={colors.brand} />
              <Text style={[styles.markAllText, { color: colors.brand }]}>{t('notif.markAll')}</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                guard(() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  router.push('/connections/me/following' as any);
                });
              }}
              style={styles.iconBtn}
            >
              <SquarePen size={20} color={colors.ink} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Segmented Control Tabs */}
      <View style={[styles.tabSelector, { backgroundColor: colors.surface2 }]}>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setTab('messages');
          }}
          style={[
            styles.segmentBtn,
            tab === 'messages' && [styles.segmentBtnActive, { backgroundColor: colors.bg }],
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: tab === 'messages' ? colors.ink : colors.muted },
              tab === 'messages' && { fontWeight: '700' },
            ]}
          >
            {t('inbox.messages')}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setTab('activity');
          }}
          style={[
            styles.segmentBtn,
            tab === 'activity' && [styles.segmentBtnActive, { backgroundColor: colors.bg }],
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: tab === 'activity' ? colors.ink : colors.muted },
              tab === 'activity' && { fontWeight: '700' },
            ]}
          >
            {t('inbox.activity')} {unreadCount > 0 ? `(${unreadCount})` : ''}
          </Text>
        </Pressable>
      </View>

      {/* Tab Content */}
      {tab === 'messages' ? (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id || String(Math.random())}
          contentContainerStyle={{ paddingVertical: 8, flexGrow: 1 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
          }
          renderItem={({ item }) => {
            const peer = item.peer;
            const title = peer?.name || peer?.username || 'User';

            return (
              <Pressable
                onPress={() => {
                  router.push({
                    pathname: '/messages/[id]',
                    params: {
                      id: peer?.id || item.id,
                      targetUserId: peer?.id,
                      targetUserName: peer?.name,
                      targetUserAvatar: peer?.avatar,
                    },
                  });
                }}
                style={({ pressed }) => [
                  styles.convoRow,
                  { borderBottomColor: colors.line },
                  pressed && { backgroundColor: colors.surface2 },
                ]}
              >
                <View style={{ position: 'relative' }}>
                  <Avatar src={peer?.avatar} size={50} />
                  {item.unread > 0 && (
                    <View style={[styles.unreadDot, { backgroundColor: colors.brand }]} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.convoHeader}>
                    <Text style={[styles.convoTitle, { color: colors.ink }]} numberOfLines={1}>
                      {title}
                    </Text>
                    <Text style={[styles.convoTime, { color: colors.muted }]}>
                      {typeof item.time === 'string' && item.time.includes('T')
                        ? new Date(item.time).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                        : item.time || 'Recently'}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.convoLast,
                      { color: item.unread > 0 ? colors.ink : colors.muted },
                      item.unread > 0 && { fontWeight: '600' },
                    ]}
                    numberOfLines={1}
                  >
                    {item.last || 'Message'}
                  </Text>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyInboxBox}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.surface2 }]}>
                <MessageCircle size={40} color={colors.brand} />
              </View>
              <Text style={[styles.emptyInboxTitle, { color: colors.ink }]}>
                No messages yet
              </Text>
              <Text style={[styles.emptyInboxDesc, { color: colors.muted }]}>
                Direct messages with friends and creators you connect with will appear here.
              </Text>
              <Button
                variant="primary"
                size="md"
                onPress={() => {
                  guard(() => {
                    router.push('/connections/me/following' as any);
                  });
                }}
                style={{ marginTop: 16 }}
              >
                Start a Conversation
              </Button>
            </View>
          }
        />
      ) : (
        <FlatList
          data={activities}
          keyExtractor={(item) => item.id || String(Math.random())}
          contentContainerStyle={{ paddingVertical: 8, flexGrow: 1 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
          }
          renderItem={({ item }) => {
            const actor = item.actor;
            return (
              <Pressable
                onPress={() => handleActivityPress(item)}
                style={({ pressed }) => [
                  styles.activityRow,
                  { borderBottomColor: colors.line },
                  !item.read && { backgroundColor: colors.surface },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={{ position: 'relative' }}>
                  <Avatar src={actor?.avatar} size={44} />
                  <View
                    style={[
                      styles.actBadge,
                      { backgroundColor: getActivityBadgeColor(item.type) },
                    ]}
                  >
                    {getActivityIcon(item.type)}
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.actText, { color: colors.ink }]} numberOfLines={2}>
                    <Text style={{ fontWeight: '700' }}>
                      {actor?.username ? `@${actor.username} ` : ''}
                    </Text>
                    {item.text || 'interacted with your content'}
                  </Text>
                  <Text style={[styles.actTime, { color: colors.muted }]}>
                    {formatActivityTimestamp(item.time)}
                  </Text>
                </View>
                {item.video?.thumbnailUrl && (
                  <Image
                    source={{ uri: item.video.thumbnailUrl }}
                    style={styles.actThumb}
                    contentFit="cover"
                  />
                )}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyInboxBox}>
              <View style={[styles.emptyIconCircle, { backgroundColor: colors.surface2 }]}>
                <Bell size={40} color={colors.brand} />
              </View>
              <Text style={[styles.emptyInboxTitle, { color: colors.ink }]}>
                All caught up
              </Text>
              <Text style={[styles.emptyInboxDesc, { color: colors.muted }]}>
                When you receive likes, comments, or new followers, they'll appear right here.
              </Text>
              <Button
                variant="outline"
                size="md"
                onPress={() => router.push('/(tabs)/discover')}
                style={{ marginTop: 16 }}
              >
                Discover Creators
              </Button>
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
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  markAllText: {
    fontSize: 13,
    fontWeight: '600',
  },
  iconBtn: {
    padding: 6,
  },
  tabSelector: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginVertical: 10,
    borderRadius: 12,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  segmentBtnActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
  },
  convoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  unreadDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  convoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  convoTitle: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  convoTime: {
    fontSize: 12,
    marginLeft: 8,
  },
  convoLast: {
    fontSize: 13,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  actBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  actText: {
    fontSize: 13,
    lineHeight: 18,
  },
  actTime: {
    fontSize: 11,
    marginTop: 4,
  },
  actThumb: {
    width: 44,
    height: 56,
    borderRadius: 6,
  },
  emptyInboxBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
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
  emptyInboxTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyInboxDesc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
