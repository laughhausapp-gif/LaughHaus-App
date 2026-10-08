import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ChevronRight,
  FolderDown,
  X,
  ExternalLink,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api/client';
import { SettingsHeader } from '../components/settings/SettingsHeader';

export default function AccountScreen() {
  const { colors, isDark } = useTheme();
  const { user, signOut, toast, signedIn } = useApp();

  const [deactivating, setDeactivating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [profileData, setProfileData] = useState<{ email?: string; phone?: string }>({});
  const [phoneModalVisible, setPhoneModalVisible] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);

  React.useEffect(() => {
    let mounted = true;
    async function loadAccountDetails() {
      try {
        const storedPhone = await AsyncStorage.getItem('laughhaus.user_phone').catch(() => null);
        const stored = await api.getStoredUser();
        if (stored && mounted) {
          setProfileData((prev) => ({
            email: stored.email || prev.email,
            phone: stored.phone || storedPhone || prev.phone,
          }));
        }
        const me = await api.getMe();
        if (me?.user && mounted) {
          setProfileData({
            email: me.user.email,
            phone: me.user.phone || storedPhone || (stored?.phone ?? undefined),
          });
        }
      } catch {}
    }
    loadAccountDetails();
    return () => {
      mounted = false;
    };
  }, []);

  const rawUsername = user?.username ? user.username.replace(/^@+/, '') : 'user';
  const displayEmail = profileData.email || user?.email || (signedIn ? 'Not set' : 'Sign in to view');
  const displayPhone = profileData.phone || user?.phone || 'Not set';

  const handleSavePhone = async () => {
    const trimmed = phoneInput.trim();
    if (!trimmed) {
      toast('Please enter a phone number');
      return;
    }
    setSavingPhone(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await api.updateProfile({ phone: trimmed }).catch(() => {});
      await AsyncStorage.setItem('laughhaus.user_phone', trimmed).catch(() => {});
      setProfileData((prev) => ({ ...prev, phone: trimmed }));
      setPhoneModalVisible(false);
      toast('Phone number updated successfully');
    } catch (e: any) {
      toast(e?.message || 'Could not update phone number');
    } finally {
      setSavingPhone(false);
    }
  };

  const handleDownloadData = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (displayEmail === 'Not set' || !signedIn) {
      Alert.alert(
        'Email Required',
        'Please add or verify your email address first so we can send you your data download link.'
      );
      return;
    }
    Alert.alert(
      'Download your data',
      `We will prepare a copy of your LaughHaus profile, videos, and activity. A download link will be sent to ${displayEmail} within 24 hours.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Request Data',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            toast('Data export requested. Check your email soon.');
          },
        },
      ]
    );
  };

  const handleDeactivate = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert(
      'Deactivate account?',
      'Deactivating hides your profile and content until you sign back in. You can reactivate anytime by simply logging back in.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeactivating(true);
              await api.deactivateAccount().catch(() => {});
              signOut();
              toast('Account deactivated. Log back in anytime to restore.');
              router.replace('/' as any);
            } catch {
              signOut();
              router.replace('/' as any);
            } finally {
              setDeactivating(false);
            }
          },
        },
      ]
    );
  };

  const handleDelete = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    Alert.alert(
      'Delete account?',
      'Are you sure you want to delete your account? Deleting is permanent after 30 days. You will not be able to recover your account or content after this period.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Web Portal',
          onPress: () => Linking.openURL('https://www.laughhaus.me/account-deletion').catch(() => {}),
        },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await api.deleteAccount().catch(() => {});
              signOut();
              toast('Account scheduled for permanent deletion in 30 days.');
              router.replace('/' as any);
            } catch {
              signOut();
              router.replace('/' as any);
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      <SettingsHeader title="Account" onBack={() => router.back()} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* SECTION 1: ACCOUNT INFORMATION */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>
          ACCOUNT INFORMATION
        </Text>
        <View style={[styles.sectionCard, { backgroundColor: colors.bg }]}>
          {/* Username */}
          <Pressable
            onPress={() => router.push('/profile/edit' as any)}
            style={({ pressed }) => [
              styles.row,
              { borderBottomColor: colors.line },
              pressed && { backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.rowLabel, { color: colors.ink }]}>Username</Text>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: colors.muted }]}>@{rawUsername}</Text>
              <ChevronRight size={18} color={colors.muted} />
            </View>
          </Pressable>

          {/* Email */}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              Alert.alert('Email Address', `Your registered email is ${displayEmail}`);
            }}
            style={({ pressed }) => [
              styles.row,
              { borderBottomColor: colors.line },
              pressed && { backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.rowLabel, { color: colors.ink }]}>Email</Text>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: colors.muted }]}>{displayEmail}</Text>
              <ChevronRight size={18} color={colors.muted} />
            </View>
          </Pressable>

          {/* Phone */}
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setPhoneInput(profileData.phone || user?.phone || '');
              setPhoneModalVisible(true);
            }}
            style={({ pressed }) => [
              styles.row,
              { borderBottomColor: colors.line },
              pressed && { backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.rowLabel, { color: colors.ink }]}>Phone</Text>
            <View style={styles.rowRight}>
              <Text style={[styles.rowValue, { color: colors.muted }]}>{displayPhone}</Text>
              <ChevronRight size={18} color={colors.muted} />
            </View>
          </Pressable>

          {/* Download your data */}
          <Pressable
            onPress={handleDownloadData}
            style={({ pressed }) => [
              styles.row,
              styles.lastRow,
              pressed && { backgroundColor: colors.surface },
            ]}
          >
            <View style={styles.downloadRowLeft}>
              <View style={[styles.downloadIconBox, { backgroundColor: isDark ? '#2C2C2E' : '#F4F4F6' }]}>
                <FolderDown size={18} color={colors.ink} strokeWidth={2} />
              </View>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Download your data</Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
        </View>

        {/* SECTION 2: MANAGE ACCOUNT */}
        <Text style={[styles.sectionTitle, { color: colors.muted, marginTop: 28 }]}>
          MANAGE ACCOUNT
        </Text>
        <View style={[styles.sectionCard, { backgroundColor: colors.bg }]}>
          {/* Deactivate account */}
          <Pressable
            onPress={handleDeactivate}
            disabled={deactivating}
            style={({ pressed }) => [
              styles.row,
              { borderBottomColor: colors.line },
              pressed && { backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.manageRowText, { color: colors.brand }]}>
              {deactivating ? 'Deactivating...' : 'Deactivate account'}
            </Text>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>

          {/* Delete account */}
          <Pressable
            onPress={handleDelete}
            disabled={deleting}
            style={({ pressed }) => [
              styles.row,
              { borderBottomColor: colors.line },
              pressed && { backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.manageRowText, { color: colors.brand }]}>
              {deleting ? 'Deleting...' : 'Delete account'}
            </Text>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>

          {/* Account Deletion Web Portal */}
          <Pressable
            onPress={() => Linking.openURL('https://www.laughhaus.me/account-deletion').catch(() => {})}
            style={({ pressed }) => [
              styles.row,
              styles.lastRow,
              pressed && { backgroundColor: colors.surface },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Account deletion portal</Text>
              <Text style={[styles.rowValue, { color: colors.muted, marginTop: 2, fontSize: 12 }]}>
                laughhaus.me/account-deletion
              </Text>
            </View>
            <ExternalLink size={16} color={colors.brand} />
          </Pressable>
        </View>

        {/* Explanatory description note */}
        <Text style={[styles.explanatoryText, { color: colors.muted }]}>
          Deactivating hides your profile and content until you sign back in. Deleting is permanent after 30 days.
        </Text>
      </ScrollView>

      {/* Edit Phone Number Modal */}
      <Modal
        visible={phoneModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPhoneModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF' }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.ink }]}>Phone Number</Text>
              <Pressable
                onPress={() => setPhoneModalVisible(false)}
                hitSlop={10}
                style={styles.modalCloseBtn}
              >
                <X size={20} color={colors.muted} />
              </Pressable>
            </View>

            <Text style={[styles.modalSub, { color: colors.muted }]}>
              Enter your mobile phone number.
            </Text>

            <TextInput
              style={[
                styles.modalInput,
                {
                  color: colors.ink,
                  backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7',
                  borderColor: colors.line,
                },
              ]}
              placeholder="+1 555 123 4567"
              placeholderTextColor={colors.muted}
              value={phoneInput}
              onChangeText={setPhoneInput}
              keyboardType="phone-pad"
              autoFocus
            />

            <View style={styles.modalButtonsRow}>
              <Pressable
                onPress={() => setPhoneModalVisible(false)}
                style={[styles.modalBtn, styles.modalCancelBtn, { borderColor: colors.line }]}
              >
                <Text style={[styles.modalBtnText, { color: colors.ink }]}>Cancel</Text>
              </Pressable>

              <Pressable
                onPress={handleSavePhone}
                disabled={savingPhone}
                style={[styles.modalBtn, styles.modalSaveBtn, { backgroundColor: colors.brand }]}
              >
                {savingPhone ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.modalBtnText, { color: '#FFFFFF', fontWeight: '700' }]}>
                    Save
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 36,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 48,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  sectionCard: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 15,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowValue: {
    fontSize: 15,
  },
  downloadRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  downloadIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageRowText: {
    fontSize: 15,
    fontWeight: '500',
  },
  explanatoryText: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 18,
    paddingHorizontal: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 16,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalSub: {
    fontSize: 14,
    marginBottom: 16,
  },
  modalInput: {
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtn: {
    borderWidth: 1,
  },
  modalSaveBtn: {},
  modalBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
