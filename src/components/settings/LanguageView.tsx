import React from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
} from 'react-native';
import { ChevronLeft, Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { LangCode, languages } from '../../data/i18n';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';

interface LanguageViewProps {
  onBack: () => void;
}

export function LanguageView({ onBack }: LanguageViewProps) {
  const { colors } = useTheme();
  const { prefs, setLanguage, setAutoLanguage } = usePreferences();
  const { toast } = useApp();

  const handleSelectLanguage = (code: LangCode, name: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setAutoLanguage(false);
    setLanguage(code);
    toast(`Language set to ${name}`);
  };

  const handleToggleAuto = (val: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setAutoLanguage(val);
    toast(val ? 'Automatic device language enabled' : 'Manual language mode');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line }]}>
        <Pressable onPress={onBack} style={styles.backBtn} hitSlop={12}>
          <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Language</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Device Language Auto Toggle */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Device language</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Automatically match your system phone language.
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

        {/* Available Languages */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>AVAILABLE LANGUAGES</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {languages.map((lang, idx) => {
            const isSelected = prefs.language === lang.code;
            const isLast = idx === languages.length - 1;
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
});
