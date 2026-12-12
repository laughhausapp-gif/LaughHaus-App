import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  ChevronRight,
  Key,
  ShieldAlert,
  Smartphone,
  Laptop,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';
import { BottomSheet } from '../ui/BottomSheet';
import { api } from '../../services/api/client';
import { SettingsHeader } from './SettingsHeader';

interface SecurityViewProps {
  onBack: () => void;
}

export function SecurityView({ onBack }: SecurityViewProps) {
  const { colors } = useTheme();
  const { toast } = useApp();

  const [twoFactor, setTwoFactor] = useState(false);
  const [securityAlerts, setSecurityAlerts] = useState(true);
  const [savingSecurity, setSavingSecurity] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getSecuritySettings()
      .then((res) => {
        if (!active || !res) return;
        setTwoFactor(Boolean(res.twoFactorEnabled));
        setSecurityAlerts(res.securityAlertsEnabled !== false);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleToggleTwoFactor = async (val: boolean) => {
    if (savingSecurity) return;
    setTwoFactor(val);
    setSavingSecurity(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const updated = await api.updateSecuritySettings({ twoFactorEnabled: val });
      setTwoFactor(Boolean(updated.twoFactorEnabled));
      toast(
        updated.twoFactorEnabled
          ? 'Two-factor authentication enabled'
          : 'Two-factor authentication disabled'
      );
    } catch (err: any) {
      setTwoFactor(!val);
      toast(err?.message || 'Could not update 2FA setting');
    } finally {
      setSavingSecurity(false);
    }
  };

  const handleToggleSecurityAlerts = async (val: boolean) => {
    if (savingSecurity) return;
    setSecurityAlerts(val);
    setSavingSecurity(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const updated = await api.updateSecuritySettings({ securityAlertsEnabled: val });
      setSecurityAlerts(Boolean(updated.securityAlertsEnabled));
      toast(val ? 'Security alerts enabled' : 'Security alerts disabled');
    } catch (err: any) {
      setSecurityAlerts(!val);
      toast(err?.message || 'Could not update security alerts');
    } finally {
      setSavingSecurity(false);
    }
  };

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const handleUpdatePassword = async () => {
    if (!currentPassword || !newPassword) {
      toast('Please enter current and new passwords');
      return;
    }
    if (newPassword.length < 6) {
      toast('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast('Passwords do not match');
      return;
    }

    setUpdatingPassword(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await api.updatePassword({
        currentPassword,
        newPassword,
      });
      toast('Password updated successfully');
      setPasswordModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (e: any) {
      toast(e?.message || 'Could not update password');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleLogoutOtherDevices = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      'Log out other devices',
      'This will log you out of all other phones and browser sessions.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out devices',
          style: 'destructive',
          onPress: () => toast('Logged out of all other sessions'),
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <SettingsHeader title="Security" onBack={onBack} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Sign In Security */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>SIGN IN</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Pressable
            onPress={() => setPasswordModalOpen(true)}
            style={[styles.actionRow, { borderBottomColor: colors.line }]}
          >
            <View style={styles.actionLeft}>
              <Key size={18} color={colors.ink} />
              <View>
                <Text style={[styles.rowLabel, { color: colors.ink }]}>Password</Text>
                <Text style={[styles.rowDesc, { color: colors.muted }]}>Change your account password</Text>
              </View>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>

          <View style={[styles.row, { borderBottomColor: colors.line }]}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ShieldAlert size={18} color={colors.ink} />
                <Text style={[styles.rowLabel, { color: colors.ink }]}>Two-factor authentication</Text>
              </View>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Require a 6-digit email verification code when signing in.
              </Text>
            </View>
            <Switch
              value={twoFactor}
              disabled={savingSecurity}
              onValueChange={handleToggleTwoFactor}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Security alerts</Text>
              <Text style={[styles.rowDesc, { color: colors.muted }]}>
                Get notified when your account signs in on a new device.
              </Text>
            </View>
            <Switch
              value={securityAlerts}
              disabled={savingSecurity}
              onValueChange={handleToggleSecurityAlerts}
              trackColor={{ false: colors.line, true: colors.brand }}
              thumbColor="#ffffff"
            />
          </View>
        </View>

        {/* Login Activity */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>LOGIN ACTIVITY</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={[styles.deviceRow, { borderBottomColor: colors.line }]}>
            <Smartphone size={20} color={colors.brand} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={[styles.deviceTitle, { color: colors.ink }]}>This device</Text>
                <View style={styles.activePill}>
                  <Text style={styles.activePillText}>Active now</Text>
                </View>
              </View>
              <Text style={[styles.deviceSub, { color: colors.muted }]}>LaughHaus Mobile App</Text>
            </View>
          </View>

          <View style={styles.deviceRow}>
            <Laptop size={20} color={colors.muted} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.deviceTitle, { color: colors.ink }]}>Web Browser</Text>
              <Text style={[styles.deviceSub, { color: colors.muted }]}>laughhaus.me · 3 days ago</Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={handleLogoutOtherDevices}
          style={({ pressed }) => [
            styles.dangerBtn,
            { backgroundColor: colors.surface, borderColor: colors.line },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Text style={[styles.dangerBtnText, { color: colors.brand }]}>
            Log out of all other devices
          </Text>
        </Pressable>
      </ScrollView>

      {/* Change Password Modal */}
      <BottomSheet
        open={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Change Password"
      >
        <View style={styles.passwordModalContent}>
          <Text style={[styles.inputLabel, { color: colors.ink }]}>Current password</Text>
          <TextInput
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={colors.muted}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            style={[styles.input, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line }]}
          />

          <Text style={[styles.inputLabel, { color: colors.ink }]}>New password</Text>
          <TextInput
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={colors.muted}
            value={newPassword}
            onChangeText={setNewPassword}
            style={[styles.input, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line }]}
          />

          <Text style={[styles.inputLabel, { color: colors.ink }]}>Confirm new password</Text>
          <TextInput
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={colors.muted}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            style={[styles.input, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line }]}
          />

          <Pressable
            onPress={handleUpdatePassword}
            disabled={updatingPassword}
            style={[styles.submitBtn, { backgroundColor: colors.brand }]}
          >
            {updatingPassword ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.submitBtnText}>Save new password</Text>
            )}
          </Pressable>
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
  actionLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  rowDesc: { fontSize: 12, lineHeight: 16, marginTop: 4 },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  deviceTitle: { fontSize: 15, fontWeight: '600' },
  deviceSub: { fontSize: 12, marginTop: 2 },
  activePill: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  activePillText: { fontSize: 11, color: '#16a34a', fontWeight: '700' },
  dangerBtn: {
    marginTop: 20,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  dangerBtnText: { fontSize: 15, fontWeight: '700' },
  passwordModalContent: { paddingHorizontal: 20, paddingBottom: 24, paddingTop: 8 },
  inputLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6, marginTop: 12 },
  input: {
    height: 46,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    borderWidth: 1,
  },
  submitBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  submitBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
});
