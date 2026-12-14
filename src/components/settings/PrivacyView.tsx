import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ChevronRight,
  MessageSquare,
  Mail,
  AtSign,
  Tag,
  Check,
  UserX,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';
import { BottomSheet } from '../ui/BottomSheet';
import { Avatar } from '../ui/Avatar';
import { api } from '../../services/api/client';
import { removeBlockedUser } from '../../data/userInteractions';
import { SettingsHeader } from './SettingsHeader';

interface PrivacyViewProps {
  onBack: () => void;
}

type Audience = 'Everyone' | 'Following' | 'No one';

export function PrivacyView({ onBack }: PrivacyViewProps) {
  const { colors } = useTheme();
  const { prefs, setPref } = usePreferences();
  const { toast } = useApp();

  const [activeAudiencePicker, setActiveAudiencePicker] = useState<{
    title: string;
    key: string;
    current: Audience;
  } | null>(null);

  const [commentsAudience, setCommentsAudience] = useState<Audience>('Everyone');
  const [messagesAudience, setMessagesAudience] = useState<Audience>('Following');
  const [mentionsAudience, setMentionsAudience] = useState<Audience>('Everyone');
  const [tagsAudience, setTagsAudience] = useState<Audience>('Following');
  const [blockedModalOpen, setBlockedModalOpen] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<
    { id: string; username: string; name: string; avatar?: string }[]
  >([]);
  const [loadingBlocked, setLoadingBlocked] = useState(false);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  const PRIVACY_AUDIENCE_KEY = '@laughhaus_privacy_audiences_v1';

  const loadBlockedUsers = () => {
    setLoadingBlocked(true);
    api
      .getBlockedUsers()
      .then((list) => {
        if (Array.isArray(list)) setBlockedUsers(list);
      })
      .catch(() => {})
      .finally(() => setLoadingBlocked(false));
  };

  useEffect(() => {
    loadBlockedUsers();
    AsyncStorage.getItem(PRIVACY_AUDIENCE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed.comments) setCommentsAudience(parsed.comments);
        if (parsed.messages) setMessagesAudience(parsed.messages);
        if (parsed.mentions) setMentionsAudience(parsed.mentions);
        if (parsed.tags) setTagsAudience(parsed.tags);
      })
      .catch(() => {});
  }, []);

  const handleUnblock = (target: { id: string; username: string; name: string }) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      `Unblock @${target.username}?`,
      'You will be able to see their videos and profile again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unblock',
          onPress: async () => {
            setUnblockingId(target.id);
            try {
              await api.unblockUser(target.id);
              removeBlockedUser(target.id);
              setBlockedUsers((prev) => prev.filter((u) => u.id !== target.id));
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              toast(`Unblocked @${target.username}`);
            } catch (err: any) {
              toast(err?.message || 'Could not unblock user');
            } finally {
              setUnblockingId(null);
            }
          },
        },
      ]
    );
  };

  const handleToggle = (key: keyof typeof prefs, value: boolean, msg?: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPref(key as any, value);
    if (msg) toast(msg);
  };

  const selectAudience = (val: Audience) => {
    if (!activeAudiencePicker) return;
    const next = {
      comments: commentsAudience,
      messages: messagesAudience,
      mentions: mentionsAudience,
      tags: tagsAudience,
      [activeAudiencePicker.key]: val,
    };
    setCommentsAudience(next.comments);
    setMessagesAudience(next.messages);
    setMentionsAudience(next.mentions);
    setTagsAudience(next.tags);
    AsyncStorage.setItem(PRIVACY_AUDIENCE_KEY, JSON.stringify(next)).catch(() => {});
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toast(`${activeAudiencePicker.title} set to ${val}`);
    setActiveAudiencePicker(null);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <SettingsHeader title="Privacy" onBack={onBack} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Account Privacy */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>ACCOUNT</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Activity status</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Allow followers to see when you were last active.
              </Text>
            </View>
            <Switch
              value={prefs.activityStatus}
              onValueChange={(val) =>
                handleToggle('activityStatus', val, val ? 'Activity status enabled' : 'Activity status hidden')
              }
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>
        </View>

        {/* Interactions */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>INTERACTIONS</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Pressable
            onPress={() =>
              setActiveAudiencePicker({ title: 'Who can comment', key: 'comments', current: commentsAudience })
            }
            style={[styles.actionRow, { borderBottomColor: colors.line }]}
          >
            <View style={styles.actionLeft}>
              <MessageSquare size={18} color={colors.ink} />
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Comments</Text>
            </View>
            <View style={styles.actionRight}>
              <Text style={[styles.rowValue, { color: colors.muted }]}>{commentsAudience}</Text>
              <ChevronRight size={18} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() =>
              setActiveAudiencePicker({ title: 'Who can message you', key: 'messages', current: messagesAudience })
            }
            style={[styles.actionRow, { borderBottomColor: colors.line }]}
          >
            <View style={styles.actionLeft}>
              <Mail size={18} color={colors.ink} />
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Direct messages</Text>
            </View>
            <View style={styles.actionRight}>
              <Text style={[styles.rowValue, { color: colors.muted }]}>{messagesAudience}</Text>
              <ChevronRight size={18} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() =>
              setActiveAudiencePicker({ title: 'Who can mention you', key: 'mentions', current: mentionsAudience })
            }
            style={[styles.actionRow, { borderBottomColor: colors.line }]}
          >
            <View style={styles.actionLeft}>
              <AtSign size={18} color={colors.ink} />
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Mentions</Text>
            </View>
            <View style={styles.actionRight}>
              <Text style={[styles.rowValue, { color: colors.muted }]}>{mentionsAudience}</Text>
              <ChevronRight size={18} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() =>
              setActiveAudiencePicker({ title: 'Who can tag you', key: 'tags', current: tagsAudience })
            }
            style={[styles.actionRow, { borderBottomColor: colors.line }]}
          >
            <View style={styles.actionLeft}>
              <Tag size={18} color={colors.ink} />
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Tags</Text>
            </View>
            <View style={styles.actionRight}>
              <Text style={[styles.rowValue, { color: colors.muted }]}>{tagsAudience}</Text>
              <ChevronRight size={18} color={colors.muted} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => {
              setBlockedModalOpen(true);
              loadBlockedUsers();
            }}
            style={styles.actionRow}
          >
            <View style={styles.actionLeft}>
              <UserX size={18} color={colors.brand} />
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Blocked accounts</Text>
            </View>
            <View style={styles.actionRight}>
              <Text style={[styles.rowValue, { color: colors.muted }]}>
                {blockedUsers.length}
              </Text>
              <ChevronRight size={18} color={colors.muted} />
            </View>
          </Pressable>
        </View>

        {/* Content Permissions */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>CONTENT PERMISSIONS</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Allow video downloads</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Allow viewers to download your public videos.
              </Text>
            </View>
            <Switch
              value={prefs.allowDownloads}
              onValueChange={(val) => handleToggle('allowDownloads', val)}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>
        </View>
      </ScrollView>

      {/* Blocked Accounts Modal */}
      <BottomSheet
        open={blockedModalOpen}
        onClose={() => setBlockedModalOpen(false)}
        title="Blocked accounts"
        subtitle="Blocked users cannot appear in your feed"
      >
        <ScrollView style={{ maxHeight: 380, paddingHorizontal: 16 }}>
          {loadingBlocked ? (
            <View style={{ paddingVertical: 32, alignItems: 'center' }}>
              <ActivityIndicator size="small" color={colors.brand} />
            </View>
          ) : blockedUsers.length === 0 ? (
            <View style={{ paddingVertical: 32, alignItems: 'center', gap: 8 }}>
              <UserX size={28} color={colors.muted} />
              <Text style={{ color: colors.muted, fontSize: 14, fontWeight: '600' }}>
                You haven't blocked any accounts
              </Text>
            </View>
          ) : (
            blockedUsers.map((u, idx) => (
              <View
                key={u.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 12,
                  borderBottomColor: colors.line,
                  borderBottomWidth: idx < blockedUsers.length - 1 ? StyleSheet.hairlineWidth : 0,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: 12 }}>
                  <Avatar src={u.avatar} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>
                      {u.name || u.username}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
                      @{u.username}
                    </Text>
                  </View>
                </View>
                <Pressable
                  disabled={unblockingId === u.id}
                  onPress={() => handleUnblock(u)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                    borderRadius: 10,
                    backgroundColor: colors.surface2,
                    borderWidth: 1,
                    borderColor: colors.line,
                    opacity: unblockingId === u.id ? 0.6 : 1,
                  }}
                >
                  <Text style={{ color: colors.brand, fontSize: 13, fontWeight: '700' }}>
                    {unblockingId === u.id ? '...' : 'Unblock'}
                  </Text>
                </Pressable>
              </View>
            ))
          )}
        </ScrollView>
      </BottomSheet>

      {/* Audience Picker Modal */}
      <BottomSheet
        open={Boolean(activeAudiencePicker)}
        onClose={() => setActiveAudiencePicker(null)}
        title={activeAudiencePicker?.title}
      >
        <View style={{ paddingVertical: 8 }}>
          {(['Everyone', 'Following', 'No one'] as Audience[]).map((option) => {
            const isSelected = activeAudiencePicker?.current === option;
            return (
              <Pressable
                key={option}
                onPress={() => selectAudience(option)}
                style={[
                  styles.optionRow,
                  { borderBottomColor: colors.line },
                  isSelected && { backgroundColor: colors.surface },
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    { color: isSelected ? colors.brand : colors.ink },
                    isSelected && { fontWeight: '700' },
                  ]}
                >
                  {option}
                </Text>
                {isSelected && <Check size={18} color={colors.brand} />}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  scroll: { paddingHorizontal: 16, paddingBottom: 40, paddingTop: 16 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginTop: 18,
  },
  card: { borderRadius: 16, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  actionRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowDesc: { fontSize: 12, lineHeight: 16, marginTop: 4 },
  rowValue: { fontSize: 14 },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionText: { fontSize: 16 },
});
