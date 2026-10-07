import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  TextInput,
  StyleSheet,
} from 'react-native';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';
import { BottomSheet } from '../ui/BottomSheet';

const AVAILABLE_INTERESTS = [
  'Comedy',
  'Memes',
  'Dance',
  'Music',
  'Travel',
  'Food',
  'Fashion',
  'Animals',
  'Family',
  'Relationships',
  'Creative',
  'Entertainment',
  'Viral',
  'Reactions',
];

interface ContentPreferencesViewProps {
  onBack: () => void;
}

export function ContentPreferencesView({ onBack }: ContentPreferencesViewProps) {
  const { colors } = useTheme();
  const { prefs, setPref } = usePreferences();
  const { toast } = useApp();

  const [keywordsModalOpen, setKeywordsModalOpen] = useState(false);
  const [blockedWords, setBlockedWords] = useState<string[]>(['nsfw', 'politics', 'spoiler']);
  const [newWordInput, setNewWordInput] = useState('');

  const toggleInterest = (category: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const exists = prefs.interests.includes(category);
    const updated = exists
      ? prefs.interests.filter((i) => i !== category)
      : [...prefs.interests, category];
    setPref('interests', updated);
  };

  const handleAddBlockedWord = () => {
    const trimmed = newWordInput.trim().toLowerCase();
    if (!trimmed) return;
    if (blockedWords.includes(trimmed)) {
      toast('Keyword already blocked');
      return;
    }
    setBlockedWords([...blockedWords, trimmed]);
    setNewWordInput('');
    toast(`"${trimmed}" added to filtered keywords`);
  };

  const handleRemoveBlockedWord = (word: string) => {
    setBlockedWords(blockedWords.filter((w) => w !== word));
    toast(`"${word}" removed`);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line }]}>
        <Pressable onPress={onBack} style={styles.backBtn} hitSlop={12}>
          <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Content preferences</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Interests */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>YOUR INTERESTS</Text>
        <Text style={[styles.sectionSubtitle, { color: colors.muted }]}>
          Select topics you enjoy to fine-tune your For You feed.
        </Text>
        <View style={styles.chipsContainer}>
          {AVAILABLE_INTERESTS.map((item) => {
            const isSelected = prefs.interests.includes(item);
            return (
              <Pressable
                key={item}
                onPress={() => toggleInterest(item)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: isSelected ? colors.brand : colors.surface,
                    borderColor: isSelected ? colors.brand : colors.line,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: isSelected ? '#ffffff' : colors.ink },
                    isSelected && { fontWeight: '700' },
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Filtering Options */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>FILTERING & FEED</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Pressable
            onPress={() => setKeywordsModalOpen(true)}
            style={[styles.actionRow, { borderBottomColor: colors.line }]}
          >
            <View>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Filtered keywords</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                {blockedWords.length} keywords currently filtered
              </Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>

          <View style={[styles.row, { borderBottomColor: colors.line }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Restricted mode</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Filters out content that might not be suitable for all audiences.
              </Text>
            </View>
            <Switch
              value={prefs.restrictedMode}
              onValueChange={(val) => {
                setPref('restrictedMode', val);
                toast(val ? 'Restricted mode enabled' : 'Restricted mode disabled');
              }}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Personalized recommendations</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Tailor recommendations based on your watching and liking activity.
              </Text>
            </View>
            <Switch
              value={prefs.personalized}
              onValueChange={(val) => setPref('personalized', val)}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>
        </View>
      </ScrollView>

      {/* Blocked Keywords Bottom Sheet */}
      <BottomSheet
        open={keywordsModalOpen}
        onClose={() => setKeywordsModalOpen(false)}
        title="Filtered Keywords"
        subtitle="Hide videos containing these keywords from your For You feed"
      >
        <View style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
          {/* Add word bar */}
          <View style={[styles.addBar, { borderColor: colors.line, backgroundColor: colors.surface }]}>
            <TextInput
              placeholder="Add keyword (e.g., spoiler)"
              placeholderTextColor={colors.muted}
              value={newWordInput}
              onChangeText={setNewWordInput}
              onSubmitEditing={handleAddBlockedWord}
              style={[styles.addInput, { color: colors.ink }]}
            />
            <Pressable
              onPress={handleAddBlockedWord}
              style={[styles.addBtn, { backgroundColor: colors.brand }]}
            >
              <Plus size={16} color="#ffffff" />
            </Pressable>
          </View>

          {/* Words list */}
          <View style={styles.wordsWrap}>
            {blockedWords.map((word) => (
              <View
                key={word}
                style={[styles.wordBadge, { backgroundColor: colors.surface, borderColor: colors.line }]}
              >
                <Text style={[styles.wordText, { color: colors.ink }]}>{word}</Text>
                <Pressable onPress={() => handleRemoveBlockedWord(word)} hitSlop={6}>
                  <X size={14} color={colors.muted} />
                </Pressable>
              </View>
            ))}
          </View>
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
    marginBottom: 4,
    marginTop: 18,
  },
  sectionSubtitle: {
    fontSize: 13,
    marginBottom: 12,
    lineHeight: 18,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: { fontSize: 13, fontWeight: '500' },
  card: { borderRadius: 16, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowDesc: { fontSize: 12, lineHeight: 16, marginTop: 4 },
  addBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 46,
    marginTop: 12,
    marginBottom: 16,
  },
  addInput: { flex: 1, fontSize: 15 },
  addBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  wordBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  wordText: { fontSize: 14, fontWeight: '500' },
});
