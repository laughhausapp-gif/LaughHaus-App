import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  StatusBar,
  BackHandler,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Clock,
  Video,
  Sparkles,
  Wallet,
  LifeBuoy,
  HelpCircle,
  FileText,
  Info,
  User,
  Lock,
  ShieldCheck,
  Bell,
  Palette,
  Globe,
  SlidersHorizontal,
  Sun,
  Moon,
  Smartphone,
  Check,
  Database,
  Eye as AccessibilityIcon,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme, ThemePreference } from '../contexts/ThemeContext';
import { usePreferences } from '../contexts/PreferencesContext';
import { useApp } from '../contexts/AppContext';
import { languageName } from '../data/i18n';
import { APP_VERSION } from '../data/brand';
import { BottomSheet } from '../components/ui/BottomSheet';
import { api } from '../services/api/client';

// Modular Subviews
import { PrivacyView } from '../components/settings/PrivacyView';
import { SecurityView } from '../components/settings/SecurityView';
import { NotificationsView } from '../components/settings/NotificationsView';
import { ContentPreferencesView } from '../components/settings/ContentPreferencesView';
import { LanguageView } from '../components/settings/LanguageView';
import { AccessibilityView } from '../components/settings/AccessibilityView';
import { DataStorageView } from '../components/settings/DataStorageView';
import { SavedView } from '../components/settings/SavedView';
import { WatchHistoryView } from '../components/settings/WatchHistoryView';
import {
  SafetyCenterView,
  HelpCenterView,
  SupportView,
  LegalView,
  AboutModal,
  MonetizationModal,
  EffectsModal,
} from '../components/settings/SupportLegalViews';

type Subscreen =
  | 'privacy'
  | 'security'
  | 'notifications'
  | 'content'
  | 'language'
  | 'accessibility'
  | 'data'
  | 'saved'
  | 'history'
  | 'safety'
  | 'help'
  | 'support'
  | 'legal'
  | null;

export default function SettingsScreen() {
  const { colors, preference, setPreference } = useTheme();
  const { prefs, t } = usePreferences();
  const { signOut, toast, signedIn } = useApp();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ screen?: string }>();

  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [activeSubscreen, setActiveSubscreen] = useState<Subscreen>(
    (params?.screen as Subscreen) || null
  );

  // Modals
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [monetizationOpen, setMonetizationOpen] = useState(false);
  const [effectsOpen, setEffectsOpen] = useState(false);

  // Videos for Saved & History
  const [feedVideos, setFeedVideos] = useState<any[]>([]);

  useEffect(() => {
    api.getFeed('for_you', 1, 10)
      .then((res) => {
        if (res?.data && res.data.length > 0) {
          setFeedVideos(res.data.filter((v: any) => v.playbackUrl));
        }
      })
      .catch(() => {});
  }, []);

  // Handle hardware back button on Android
  useEffect(() => {
    const handleHardwareBack = () => {
      if (activeSubscreen) {
        setActiveSubscreen(null);
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', handleHardwareBack);
    return () => sub.remove();
  }, [activeSubscreen]);

  const handleSignOut = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    Alert.alert('Log out', 'Are you sure you want to log out of LaughHaus?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: () => {
          signOut();
          toast("You've been logged out.");
          router.replace('/' as any);
        },
      },
    ]);
  };

  const renderSettingRow = ({
    icon: Icon,
    label,
    value,
    onPress,
    showChevron = true,
  }: {
    icon: any;
    label: string;
    value?: string;
    onPress: () => void;
    showChevron?: boolean;
  }) => (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.surface },
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: colors.surface }]}>
        <Icon size={18} color={colors.ink} strokeWidth={1.9} />
      </View>
      <Text style={[styles.rowLabel, { color: colors.ink }]}>{label}</Text>
      {value ? (
        <Text style={[styles.rowValue, { color: colors.muted }]}>{value}</Text>
      ) : showChevron ? (
        <ChevronRight size={18} color={colors.muted} />
      ) : null}
    </Pressable>
  );

  // If a subscreen is active, render it directly
  if (activeSubscreen === 'privacy') {
    return <PrivacyView onBack={() => setActiveSubscreen(null)} />;
  }
  if (activeSubscreen === 'security') {
    return <SecurityView onBack={() => setActiveSubscreen(null)} />;
  }
  if (activeSubscreen === 'notifications') {
    return <NotificationsView onBack={() => setActiveSubscreen(null)} />;
  }
  if (activeSubscreen === 'content') {
    return <ContentPreferencesView onBack={() => setActiveSubscreen(null)} />;
  }
  if (activeSubscreen === 'language') {
    return <LanguageView onBack={() => setActiveSubscreen(null)} />;
  }
  if (activeSubscreen === 'accessibility') {
    return <AccessibilityView onBack={() => setActiveSubscreen(null)} />;
  }
  if (activeSubscreen === 'data') {
    return <DataStorageView onBack={() => setActiveSubscreen(null)} />;
  }
  if (activeSubscreen === 'saved') {
    return <SavedView onBack={() => setActiveSubscreen(null)} savedVideos={feedVideos.slice(0, 3)} />;
  }
  if (activeSubscreen === 'history') {
    return <WatchHistoryView onBack={() => setActiveSubscreen(null)} historyVideos={feedVideos} />;
  }
  if (activeSubscreen === 'safety') {
    return (
      <SafetyCenterView
        onBack={() => setActiveSubscreen(null)}
        onOpenSupport={() => setActiveSubscreen('support')}
      />
    );
  }
  if (activeSubscreen === 'help') {
    return (
      <HelpCenterView
        onBack={() => setActiveSubscreen(null)}
        onOpenSupport={() => setActiveSubscreen('support')}
      />
    );
  }
  if (activeSubscreen === 'support') {
    return <SupportView onBack={() => setActiveSubscreen(null)} />;
  }
  if (activeSubscreen === 'legal') {
    return <LegalView onBack={() => setActiveSubscreen(null)} />;
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 6 }]}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={12}
        >
          <ChevronLeft size={24} color={colors.ink} strokeWidth={2.4} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>
          Settings and privacy
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Guest Banner if not signed in */}
        {!signedIn && (
          <View
            style={[
              styles.guestBanner,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.guestBannerTitle, { color: colors.ink }]}>
                Log in or sign up
              </Text>
              <Text style={[styles.guestBannerSub, { color: colors.muted }]}>
                Manage your account, saves and watch history.
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/login' as any)}
              style={[styles.guestBannerBtn, { backgroundColor: colors.brand }]}
            >
              <Text style={styles.guestBannerBtnText}>Log in</Text>
            </Pressable>
          </View>
        )}

        {/* ACCOUNT SECTION */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>
          ACCOUNT
        </Text>
        <View style={styles.sectionCard}>
          {renderSettingRow({
            icon: User,
            label: 'Account',
            onPress: () => router.push('/account' as any),
          })}
          {renderSettingRow({
            icon: Lock,
            label: 'Privacy',
            onPress: () => setActiveSubscreen('privacy'),
          })}
          {renderSettingRow({
            icon: ShieldCheck,
            label: 'Security',
            onPress: () => setActiveSubscreen('security'),
          })}
          {renderSettingRow({
            icon: Bell,
            label: 'Notifications',
            onPress: () => setActiveSubscreen('notifications'),
          })}
        </View>

        {/* CONTENT AND EXPERIENCE SECTION */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>
          CONTENT AND EXPERIENCE
        </Text>
        <View style={styles.sectionCard}>
          {renderSettingRow({
            icon: SlidersHorizontal,
            label: 'Content preferences',
            onPress: () => setActiveSubscreen('content'),
          })}
          {renderSettingRow({
            icon: Palette,
            label: 'Appearance',
            value:
              preference === 'system'
                ? 'System'
                : preference === 'dark'
                ? 'Dark'
                : 'Light',
            onPress: () => setAppearanceOpen(true),
          })}
          {renderSettingRow({
            icon: Globe,
            label: t('settings.language') || 'Language',
            value: `${languageName(prefs.language)}${
              prefs.autoLanguage ? ' · Auto' : ''
            }`,
            onPress: () => setActiveSubscreen('language'),
          })}
          {renderSettingRow({
            icon: AccessibilityIcon,
            label: 'Accessibility',
            onPress: () => setActiveSubscreen('accessibility'),
          })}
          {renderSettingRow({
            icon: Database,
            label: 'Data and storage',
            onPress: () => setActiveSubscreen('data'),
          })}
        </View>

        {/* YOUR CONTENT SECTION */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>
          YOUR CONTENT
        </Text>
        <View style={styles.sectionCard}>
          {renderSettingRow({
            icon: Bookmark,
            label: 'Saved',
            onPress: () => setActiveSubscreen('saved'),
          })}
          {renderSettingRow({
            icon: Clock,
            label: 'Watch history',
            onPress: () => setActiveSubscreen('history'),
          })}
          {renderSettingRow({
            icon: Video,
            label: 'Creator tools',
            onPress: () => router.push('/studio' as any),
          })}
          {renderSettingRow({
            icon: Sparkles,
            label: 'Effects',
            onPress: () => setEffectsOpen(true),
          })}
          {renderSettingRow({
            icon: Wallet,
            label: 'Monetization',
            value: 'Coming soon',
            showChevron: false,
            onPress: () => setMonetizationOpen(true),
          })}
        </View>

        {/* SUPPORT AND ABOUT SECTION */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>
          SUPPORT AND ABOUT
        </Text>
        <View style={styles.sectionCard}>
          {renderSettingRow({
            icon: LifeBuoy,
            label: 'Safety Center',
            onPress: () => setActiveSubscreen('safety'),
          })}
          {renderSettingRow({
            icon: HelpCircle,
            label: 'Help Center',
            onPress: () => setActiveSubscreen('help'),
          })}
          {renderSettingRow({
            icon: LifeBuoy,
            label: 'Support',
            onPress: () => setActiveSubscreen('support'),
          })}
          {renderSettingRow({
            icon: FileText,
            label: 'Legal',
            onPress: () => setActiveSubscreen('legal'),
          })}
          {renderSettingRow({
            icon: Info,
            label: 'About LaughHaus',
            value: APP_VERSION,
            showChevron: false,
            onPress: () => setAboutOpen(true),
          })}
        </View>

        {/* Log Out Button */}
        {signedIn && (
          <View style={styles.logoutContainer}>
            <Pressable
              onPress={handleSignOut}
              style={({ pressed }) => [
                styles.logoutBtn,
                { backgroundColor: colors.surface },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={[styles.logoutText, { color: colors.brand }]}>
                Log out
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      {/* Appearance Bottom Sheet */}
      <BottomSheet
        open={appearanceOpen}
        onClose={() => setAppearanceOpen(false)}
        title="Appearance"
        subtitle="Choose how LaughHaus looks. We'll remember your choice."
      >
        <View style={styles.sheetBody}>
          {[
            {
              key: 'light' as ThemePreference,
              label: 'Light',
              icon: Sun,
              desc: 'Bright and clean. The LaughHaus default.',
            },
            {
              key: 'dark' as ThemePreference,
              label: 'Dark',
              icon: Moon,
              desc: 'Deep near-black, built for watching.',
            },
            {
              key: 'system' as ThemePreference,
              label: 'System',
              icon: Smartphone,
              desc: 'Follow your device setting.',
            },
          ].map((item) => {
            const isSelected = preference === item.key;
            const Icon = item.icon;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  setPreference(item.key);
                  setAppearanceOpen(false);
                }}
                style={[
                  styles.themeOption,
                  {
                    borderColor: isSelected ? colors.brand : colors.line,
                    borderWidth: isSelected ? 2 : 1,
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                <View
                  style={[
                    styles.themeIconBox,
                    { backgroundColor: colors.surface2 },
                  ]}
                >
                  <Icon size={18} color={colors.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.themeLabel, { color: colors.ink }]}>
                    {item.label}
                  </Text>
                  <Text style={[styles.themeDesc, { color: colors.muted }]}>
                    {item.desc}
                  </Text>
                </View>
                {isSelected && (
                  <View
                    style={[
                      styles.checkCircle,
                      { backgroundColor: colors.brand },
                    ]}
                  >
                    <Check size={14} color="#ffffff" strokeWidth={3} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>

      {/* About LaughHaus Modal */}
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Monetization Coming Soon Modal */}
      <MonetizationModal open={monetizationOpen} onClose={() => setMonetizationOpen(false)} />

      {/* Effects Catalogue Modal */}
      <EffectsModal open={effectsOpen} onClose={() => setEffectsOpen(false)} />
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
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  scrollContent: {
    paddingBottom: 48,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 8,
  },
  sectionCard: {
    marginHorizontal: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 14,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  rowValue: {
    fontSize: 14,
  },
  guestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 4,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  guestBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  guestBannerSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  guestBannerBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  guestBannerBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  logoutContainer: {
    paddingHorizontal: 16,
    paddingTop: 32,
  },
  logoutBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600',
  },
  sheetBody: {
    padding: 16,
    gap: 10,
  },
  themeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    gap: 12,
  },
  themeIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  themeDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
