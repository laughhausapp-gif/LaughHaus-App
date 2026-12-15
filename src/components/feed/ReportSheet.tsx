import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { ChevronRight, Flag } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { BottomSheet } from '../ui/BottomSheet';
import { useTheme } from '../../contexts/ThemeContext';

export const REPORT_REASONS = [
  'Sexual or inappropriate content',
  'Hate speech',
  'Bullying or harassment',
  'Violence',
  'Spam or scams',
  'Other violations',
] as const;

interface ReportReasonListProps {
  onSelectReason: (reason: string) => void;
}

export function ReportReasonList({ onSelectReason }: ReportReasonListProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.list}>
      {REPORT_REASONS.map((reason, idx) => (
        <Pressable
          key={reason}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            onSelectReason(reason);
          }}
          style={({ pressed }) => [
            styles.row,
            {
              borderBottomColor: colors.line,
              borderBottomWidth: idx < REPORT_REASONS.length - 1 ? StyleSheet.hairlineWidth : 0,
            },
            pressed && { opacity: 0.7 },
          ]}
        >
          <View style={styles.left}>
            <Flag size={16} color={colors.brand} />
            <Text style={[styles.label, { color: colors.ink }]}>{reason}</Text>
          </View>
          <ChevronRight size={18} color={colors.muted} />
        </Pressable>
      ))}
    </View>
  );
}

interface ReportSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  onSelectReason: (reason: string) => void;
}

export function ReportSheet({
  open,
  onClose,
  title = 'Report',
  onSelectReason,
}: ReportSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle="Select a reason. Our team reviews reports within 24 hours."
    >
      <ReportReasonList
        onSelectReason={(reason) => {
          onClose();
          onSelectReason(reason);
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 12,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
});
