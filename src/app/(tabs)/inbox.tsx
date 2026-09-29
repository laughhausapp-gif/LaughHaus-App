import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  FlatList,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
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
import { conversations } from '../../data/inbox';
import { getUser } from '../../data/users';
import { resolveAsset } from '../../data/assets';
import { ActivityType } from '../../types';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';

export default function InboxScreen() {
  const { colors } = useTheme();
  const { t } = usePreferences();
  const { notifications, markRead, markAllRead, unreadCount } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );
  const [tab, setTab] = useState<'activity' | 'messages'>('messages');

  const getActivityIcon = (type: ActivityType) => {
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

  const getActivityBadgeColor = (type: ActivityType) => {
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
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                markAllRead();
              }}
              style={styles.markAllBtn}
            >
              <CheckCheck size={18} color={colors.brand} />
              <Text style={[styles.markAllText, { color: colors.brand }]}>Mark read</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                router.push('/messages/c1' as any);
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
            Direct Messages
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
            Activities {unreadCount > 0 ? `(${unreadCount})` : ''}
          </Text>
        </Pressable>
      </View>

      {/* Tab Content */}
      {tab === 'messages' ? (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingVertical: 8 }}
          renderItem={({ item }) => {
            const otherUserId = item.userIds.find((id) => id !== 'me') ?? item.userIds[0];
            const otherUser = getUser(otherUserId);
            const title = item.groupName ?? otherUser.name;

            return (
              <Pressable
                onPress={() => router.push(`/messages/${item.id}` as any)}
                style={({ pressed }) => [
                  styles.convoRow,
                  { borderBottomColor: colors.line },
                  pressed && { backgroundColor: colors.surface2 },
                ]}
              >
                <View style={{ position: 'relative' }}>
                  <Avatar src={otherUser.avatar} size={50} />
                  {item.unread > 0 && (
                    <View style={[styles.unreadDot, { backgroundColor: colors.brand }]} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.convoHeader}>
                    <Text style={[styles.convoTitle, { color: colors.ink }]} numberOfLines={1}>
                      {title}
                    </Text>
                    <Text style={[styles.convoTime, { color: colors.muted }]}>{item.time}</Text>
                  </View>
                  <Text
                    style={[
                      styles.convoLast,
                      { color: item.unread > 0 ? colors.ink : colors.muted },
                      item.unread > 0 && { fontWeight: '600' },
                    ]}
                    numberOfLines={1}
                  >
                    {item.last}
                  </Text>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 80, paddingHorizontal: 32 }}>
              <MessageCircle size={48} color={colors.muted} style={{ marginBottom: 12, opacity: 0.6 }} />
              <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700', marginBottom: 6, textAlign: 'center' }}>
                No messages yet
              </Text>
              <Text style={{ color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 }}>
                Direct messages from people you follow will appear here.
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingVertical: 8 }}
          renderItem={({ item }) => {
            const actUser = item.userId ? getUser(item.userId) : null;
            return (
              <Pressable
                onPress={() => markRead(item.id)}
                style={({ pressed }) => [
                  styles.activityRow,
                  { borderBottomColor: colors.line },
                  item.unread && { backgroundColor: colors.surface },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={{ position: 'relative' }}>
                  <Avatar src={actUser?.avatar} size={44} />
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
                    <Text style={{ fontWeight: '700' }}>{actUser ? `@${actUser.username} ` : ''}</Text>
                    {item.text}
                  </Text>
                  <Text style={[styles.actTime, { color: colors.muted }]}>{item.time}</Text>
                </View>
                {item.thumb && (
                  <Image
                    source={resolveAsset(item.thumb)}
                    style={styles.actThumb}
                    contentFit="cover"
                  />
                )}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 80, paddingHorizontal: 32 }}>
              <Bell size={48} color={colors.muted} style={{ marginBottom: 12, opacity: 0.6 }} />
              <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700', marginBottom: 6, textAlign: 'center' }}>
                All caught up
              </Text>
              <Text style={{ color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 }}>
                When you receive likes, comments, or followers, they'll appear here.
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
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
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
    fontWeight: '500',
  },
  convoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  convoTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  convoTime: {
    fontSize: 11,
  },
  convoLast: {
    fontSize: 13,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
    marginTop: 2,
  },
  actThumb: {
    width: 40,
    height: 48,
    borderRadius: 6,
  },
});
