import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
} from 'react-native';
import {
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Mail,
  AtSign,
  Tag,
  Check,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';
import { BottomSheet } from '../ui/BottomSheet';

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

  const handleToggle = (key: keyof typeof prefs, value: boolean, msg?: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPref(key as any, value);
    if (msg) toast(msg);
  };

  const selectAudience = (val: Audience) => {
    if (!activeAudiencePicker) return;
    if (activeAudiencePicker.key === 'comments') setCommentsAudience(val);
    if (activeAudiencePicker.key === 'messages') setMessagesAudience(val);
    if (activeAudiencePicker.key === 'mentions') setMentionsAudience(val);
    if (activeAudiencePicker.key === 'tags') setTagsAudience(val);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toast(`${activeAudiencePicker.title} set to ${val}`);
    setActiveAudiencePicker(null);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line }]}>
        <Pressable onPress={onBack} style={styles.backBtn} hitSlop={12}>
          <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Privacy</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Account Privacy */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>ACCOUNT</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.row, { borderBottomColor: colors.line }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Private account</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Only users you approve can follow you and view your videos.
              </Text>
            </View>
            <Switch
              value={prefs.privateAccount}
              onValueChange={(val) =>
                handleToggle('privateAccount', val, val ? 'Account is now private' : 'Account is now public')
              }
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Activity status</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Allow followers to see when you were last active.
              </Text>
            </View>
            <Switch
              value={prefs.activityStatus}
              onValueChange={(val) => handleToggle('activityStatus', val)}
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
            style={styles.actionRow}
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
        </View>

        {/* Content Permissions */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>CONTENT PERMISSIONS</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.row, { borderBottomColor: colors.line }]}>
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

          <View style={[styles.row, { borderBottomColor: colors.line }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Allow Duet</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Allow other creators to post duets side-by-side with your video.
              </Text>
            </View>
            <Switch
              value={prefs.allowDuet}
              onValueChange={(val) => handleToggle('allowDuet', val)}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Allow Stitch</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Allow other creators to clip and use parts of your video in theirs.
              </Text>
            </View>
            <Switch
              value={prefs.allowStitch}
              onValueChange={(val) => handleToggle('allowStitch', val)}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>
        </View>
      </ScrollView>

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
