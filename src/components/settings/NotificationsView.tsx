import React from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
} from 'react-native';
import { ChevronLeft, Bell } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { notificationKeys, NotificationKey, usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';

interface NotificationsViewProps {
  onBack: () => void;
}

export function NotificationsView({ onBack }: NotificationsViewProps) {
  const { colors } = useTheme();
  const { prefs, setPref, setNotification } = usePreferences();
  const { notify, toast } = useApp();

  const handlePauseAll = (val: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPref('pauseAllNotifications', val);
    toast(val ? 'All notifications paused' : 'Notifications resumed');
  };

  const handleToggleAlert = (key: NotificationKey, val: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (prefs.pauseAllNotifications) {
      setPref('pauseAllNotifications', false);
    }
    setNotification(key, val);
  };

  const handleTestAlert = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    notify({
      type: 'system',
      text: 'LaughHaus: This is a preview of your push notification.',
    });
    toast('Test notification triggered!');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line }]}>
        <Pressable onPress={onBack} style={styles.backBtn} hitSlop={12}>
          <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Notifications</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Pause All */}
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Pause all</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Temporarily silence all notifications on this device.
              </Text>
            </View>
            <Switch
              value={prefs.pauseAllNotifications}
              onValueChange={handlePauseAll}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>
        </View>

        {/* Alerts Section */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>ALERTS</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {notificationKeys.map((key, idx) => {
            const isLast = idx === notificationKeys.length - 1;
            const isEnabled = prefs.notifications[key] && !prefs.pauseAllNotifications;
            return (
              <View
                key={key}
                style={[
                  styles.row,
                  !isLast && { borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Text style={[styles.rowLabel, { color: colors.ink }]}>{key}</Text>
                <Switch
                  value={isEnabled}
                  onValueChange={(val) => handleToggleAlert(key, val)}
                  trackColor={{ false: colors.line, true: colors.brand }}
                  thumbColor="#ffffff"
                />
              </View>
            );
          })}
        </View>

        {/* Test Notification Button */}
        <Pressable
          onPress={handleTestAlert}
          style={({ pressed }) => [
            styles.testBtn,
            { backgroundColor: colors.surface, borderColor: colors.line },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Bell size={18} color={colors.brand} />
          <Text style={[styles.testBtnText, { color: colors.ink }]}>Send a test notification</Text>
        </Pressable>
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
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
  },
  testBtnText: { fontSize: 15, fontWeight: '600' },
});
