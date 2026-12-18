import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  TextInput,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Check, Search, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { LangCode, languages } from '../../data/i18n';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';
import { SettingsHeader } from './SettingsHeader';

interface LanguageViewProps {
  onBack: () => void;
}

export function LanguageView({ onBack }: LanguageViewProps) {
  const { colors } = useTheme();
  const { prefs, setLanguage, setAutoLanguage, translatingUi, t } = usePreferences();
  const { toast } = useApp();
  const [search, setSearch] = useState('');

  const filteredLanguages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return languages;
    return languages.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.native.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [search]);

  const handleSelectLanguage = (code: LangCode, name: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setAutoLanguage(false);
    setLanguage(code);
    toast(`${t('lang.changed')} ${name}`);
  };

  const handleToggleAuto = (val: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setAutoLanguage(val);
    toast(val ? 'Automatic device language enabled' : 'Manual language mode');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <SettingsHeader title={t('lang.title')} onBack={onBack} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {translatingUi && (
          <View style={[styles.translatingBanner, { backgroundColor: colors.surface }]}>
            <ActivityIndicator size="small" color={colors.brand} />
            <Text style={[styles.translatingText, { color: colors.ink }]}>
              {t('lang.translatingApp')}
            </Text>
          </View>
        )}

        {/* Device Language Auto Toggle */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>{t('lang.deviceLang')}</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                {t('lang.deviceLangDesc')}
              </Text>
            </View>
            <Switch
              value={prefs.autoLanguage}
              onValueChange={handleToggleAuto}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>
        </View>

        {/* Search Languages */}
        <View style={[styles.searchBox, { backgroundColor: colors.surface }]}>
          <Search size={16} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('lang.searchPlaceholder')}
            placeholderTextColor={colors.muted}
            style={[styles.searchInput, { color: colors.ink }]}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <X size={16} color={colors.muted} />
            </Pressable>
          )}
        </View>

        {/* Available Languages */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>
          {t('lang.available').toUpperCase()} ({filteredLanguages.length})
        </Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {filteredLanguages.map((lang, idx) => {
            const isSelected = prefs.language === lang.code;
            const isLast = idx === filteredLanguages.length - 1;
            return (
              <Pressable
                key={lang.code}
                onPress={() => handleSelectLanguage(lang.code, lang.name)}
                style={({ pressed }) => [
                  styles.langRow,
                  !isLast && { borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth },
                  pressed && { backgroundColor: colors.surface2 },
                ]}
              >
                <View>
                  <Text style={[styles.nativeText, { color: colors.ink }]}>{lang.native}</Text>
                  <Text style={[styles.subText, { color: colors.muted }]}>{lang.name}</Text>
                </View>
                {isSelected && <Check size={18} color={colors.brand} strokeWidth={2.5} />}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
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
  },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowDesc: { fontSize: 12, lineHeight: 16, marginTop: 4 },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  nativeText: { fontSize: 15, fontWeight: '600' },
  subText: { fontSize: 12, marginTop: 2 },
  translatingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 12,
  },
  translatingText: { fontSize: 13, fontWeight: '600' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 14,
    marginTop: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
});
