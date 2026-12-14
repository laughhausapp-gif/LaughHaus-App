import React from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';
import { SettingsHeader } from './SettingsHeader';

const TEXT_SIZES = ['Small', 'Default', 'Large', 'Largest'];

interface AccessibilityViewProps {
  onBack: () => void;
}

export function AccessibilityView({ onBack }: AccessibilityViewProps) {
  const { colors } = useTheme();
  const { prefs, setPref } = usePreferences();
  const { toast } = useApp();

  const handleSetTextSize = (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPref('textSize', idx);
    toast(`Text size set to ${TEXT_SIZES[idx]}`);
  };

  const handleToggle = (key: keyof typeof prefs, val: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPref(key as any, val);
    const labelMap: Record<string, string> = {
      captions: 'Captions',
      reducedMotion: 'Reduced motion',
      highContrast: 'High contrast',
      screenReader: 'Screen reader labels',
    };
    if (labelMap[key as string]) {
      toast(`${labelMap[key as string]} ${val ? 'enabled' : 'disabled'}`);
    }
  };

  const previewScale =
    prefs.textSize === 0 ? 0.9 : prefs.textSize === 2 ? 1.14 : prefs.textSize === 3 ? 1.28 : 1;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <SettingsHeader title="Accessibility" onBack={onBack} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Reading Section */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>READING & TEXT SIZE</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.textSizeBox}>
            <View style={styles.textSizeHeader}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Text size</Text>
              <Text style={[styles.rowValue, { color: colors.brand, fontWeight: '700' }]}>
                {TEXT_SIZES[prefs.textSize] || 'Default'}
              </Text>
            </View>
            <View style={styles.sizeBtnRow}>
              {TEXT_SIZES.map((label, idx) => {
                const isSelected = prefs.textSize === idx;
                return (
                  <Pressable
                    key={label}
                    onPress={() => handleSetTextSize(idx)}
                    style={[
                      styles.sizeBtn,
                      {
                        backgroundColor: isSelected ? colors.brand : colors.surface2,
                        borderColor: isSelected ? colors.brand : colors.line,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sizeBtnText,
                        { color: isSelected ? '#ffffff' : colors.ink },
                        isSelected && { fontWeight: '700' },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text
              style={{
                marginTop: 12,
                color: prefs.highContrast ? colors.ink : colors.muted,
                fontSize: Math.round(13 * previewScale),
                lineHeight: Math.round(18 * previewScale),
                fontWeight: prefs.highContrast ? '600' : '400',
              }}
            >
              Preview: Captions and feed text will appear at this size across LaughHaus.
            </Text>
          </View>
        </View>

        {/* Display & Motion */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>DISPLAY AND MOTION</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.row, { borderBottomColor: colors.line }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Captions</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Display subtitles automatically on supported videos.
              </Text>
            </View>
            <Switch
              value={prefs.captions}
              onValueChange={(val) => handleToggle('captions', val)}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={[styles.row, { borderBottomColor: colors.line }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Reduced motion</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Minimize screen animations, feed transitions, and video zoom effects.
              </Text>
            </View>
            <Switch
              value={prefs.reducedMotion}
              onValueChange={(val) => handleToggle('reducedMotion', val)}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={[styles.row, { borderBottomColor: colors.line }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>High contrast</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Enhance contrast across buttons, labels, and borders for readability.
              </Text>
            </View>
            <Switch
              value={prefs.highContrast}
              onValueChange={(val) => handleToggle('highContrast', val)}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Screen reader labels</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Optimize audio descriptions and assistive labels.
              </Text>
            </View>
            <Switch
              value={prefs.screenReader}
              onValueChange={(val) => handleToggle('screenReader', val)}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>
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
  textSizeBox: { padding: 16 },
  textSizeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sizeBtnRow: { flexDirection: 'row', gap: 8 },
  sizeBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  sizeBtnText: { fontSize: 13 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowDesc: { fontSize: 12, lineHeight: 16, marginTop: 4 },
  rowValue: { fontSize: 14 },
});
