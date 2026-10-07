import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
  Alert,
} from 'react-native';
import { ChevronLeft, Database, Trash2 } from 'lucide-react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';

interface DataStorageViewProps {
  onBack: () => void;
}

export function DataStorageView({ onBack }: DataStorageViewProps) {
  const { colors } = useTheme();
  const { prefs, setPref } = usePreferences();
  const { toast } = useApp();

  const [cacheSizeMb, setCacheSizeMb] = useState<number>(38.4);
  const [wifiOnly, setWifiOnly] = useState(true);
  const [videoQuality, setVideoQuality] = useState<'Auto' | 'HD' | 'Data Saver'>('Auto');

  const handleClearCache = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      'Clear cache',
      'This will clear temporarily cached previews and images. Your saved videos and account data will not be affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              await Image.clearMemoryCache();
              await Image.clearDiskCache();
            } catch {}
            setCacheSizeMb(0);
            toast('Cache successfully cleared');
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line }]}>
        <Pressable onPress={onBack} style={styles.backBtn} hitSlop={12}>
          <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Data and storage</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Playback Section */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>PLAYBACK & DATA USAGE</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.row, { borderBottomColor: colors.line }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Data saver</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Stream videos in lower resolution when using cellular data.
              </Text>
            </View>
            <Switch
              value={prefs.dataSaver}
              onValueChange={(val) => {
                setPref('dataSaver', val);
                toast(val ? 'Data saver enabled' : 'Data saver disabled');
              }}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={[styles.row, { borderBottomColor: colors.line }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Download over Wi-Fi only</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Only save videos when connected to a Wi-Fi network.
              </Text>
            </View>
            <Switch
              value={wifiOnly}
              onValueChange={setWifiOnly}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>

          {/* Video Streaming Quality Picker */}
          <View style={styles.qualityBox}>
            <Text style={[styles.rowLabel, { color: colors.ink, marginBottom: 10 }]}>
              Streaming quality
            </Text>
            <View style={styles.qualityRow}>
              {(['Auto', 'HD', 'Data Saver'] as const).map((q) => {
                const isSelected = videoQuality === q;
                return (
                  <Pressable
                    key={q}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      setVideoQuality(q);
                    }}
                    style={[
                      styles.qualityBtn,
                      {
                        backgroundColor: isSelected ? colors.brand : colors.surface2,
                        borderColor: isSelected ? colors.brand : colors.line,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.qualityBtnText,
                        { color: isSelected ? '#ffffff' : colors.ink },
                        isSelected && { fontWeight: '700' },
                      ]}
                    >
                      {q}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Storage Section */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>DEVICE STORAGE & CACHE</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.cacheBox}>
            <View style={styles.cacheHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Database size={18} color={colors.ink} />
                <Text style={[styles.rowLabel, { color: colors.ink }]}>App cache</Text>
              </View>
              <Text style={[styles.cacheSize, { color: colors.muted }]}>
                {cacheSizeMb > 0 ? `${cacheSizeMb.toFixed(1)} MB` : '0 MB'}
              </Text>
            </View>

            {/* Storage Progress bar */}
            <View style={[styles.barBg, { backgroundColor: colors.surface2 }]}>
              <View
                style={[
                  styles.barFill,
                  {
                    backgroundColor: colors.brand,
                    width: `${Math.min(100, (cacheSizeMb / 100) * 100)}%`,
                  },
                ]}
              />
            </View>

            <Pressable
              onPress={handleClearCache}
              disabled={cacheSizeMb === 0}
              style={({ pressed }) => [
                styles.clearBtn,
                { backgroundColor: colors.surface2, borderColor: colors.line },
                cacheSizeMb === 0 && { opacity: 0.5 },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Trash2 size={16} color={colors.brand} />
              <Text style={[styles.clearBtnText, { color: colors.brand }]}>Clear cache</Text>
            </Pressable>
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
  qualityBox: { padding: 16 },
  qualityRow: { flexDirection: 'row', gap: 8 },
  qualityBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  qualityBtnText: { fontSize: 13 },
  cacheBox: { padding: 16 },
  cacheHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cacheSize: { fontSize: 14, fontWeight: '600' },
  barBg: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 16 },
  barFill: { height: '100%', borderRadius: 4 },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  clearBtnText: { fontSize: 14, fontWeight: '700' },
});
