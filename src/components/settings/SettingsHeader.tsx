import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';

interface SettingsHeaderProps {
  title: string;
  onBack: () => void;
  rightElement?: React.ReactNode;
}

export function SettingsHeader({ title, onBack, rightElement }: SettingsHeaderProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  return (
    <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 8 }]}>
      <Pressable
        onPress={onBack}
        style={styles.backBtn}
        hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
      </Pressable>
      <Text style={[styles.headerTitle, { color: colors.ink }]} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.rightBox}>
        {rightElement || <View style={{ width: 44 }} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  rightBox: {
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
