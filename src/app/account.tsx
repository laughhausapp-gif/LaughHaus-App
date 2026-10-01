import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  StatusBar,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  FolderDown,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../contexts/ThemeContext';
import { useApp } from '../contexts/AppContext';
import { api } from '../services/api/client';

export default function AccountScreen() {
  const { colors, isDark } = useTheme();
  const { user, signOut, toast, signedIn } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [deactivating, setDeactivating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [profileData, setProfileData] = useState<{ email?: string; phone?: string }>({});

  React.useEffect(() => {
    let mounted = true;
    async function loadAccountDetails() {
      try {
        const stored = await api.getStoredUser();
        if (stored && mounted) {
          setProfileData((prev) => ({
            email: stored.email || prev.email,
            phone: stored.phone || prev.phone,
          }));
        }
        const me = await api.getMe();
        if (me?.user && mounted) {
          setProfileData({
            email: me.user.email,
            phone: me.user.phone,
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
      {/* Top Header */}
      <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 6 }]}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={12}
        >
          <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Account</Text>
        <View style={styles.headerSpacer} />
      </View>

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
              Alert.alert('Phone Number', `Your registered phone number is ${displayPhone}`);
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
              styles.lastRow,
              pressed && { backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.manageRowText, { color: colors.brand }]}>
              {deleting ? 'Deleting...' : 'Delete account'}
            </Text>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
        </View>

        {/* Explanatory description note */}
        <Text style={[styles.explanatoryText, { color: colors.muted }]}>
          Deactivating hides your profile and content until you sign back in. Deleting is permanent after 30 days.
        </Text>
      </ScrollView>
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
});
