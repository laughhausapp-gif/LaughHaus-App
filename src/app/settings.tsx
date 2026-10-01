import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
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
import { legalDocs } from '../data/legal';
import { BottomSheet } from '../components/ui/BottomSheet';

export default function SettingsScreen() {
  const { colors, preference, setPreference } = useTheme();
  const { prefs, t } = usePreferences();
  const { signOut, toast, signedIn } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  // BottomSheet modal states
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<string | null>(null);
  const [infoModalTitle, setInfoModalTitle] = useState<string | null>(null);
  const [infoModalBody, setInfoModalBody] = useState<string | null>(null);

  const handleSignOut = () => {
    signOut();
    toast("You've been logged out.");
    router.replace('/' as any);
  };

  const openInfo = (title: string, body: string) => {
    setInfoModalTitle(title);
    setInfoModalBody(body);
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
            onPress: () => setLegalDoc('Privacy Policy'),
          })}
          {renderSettingRow({
            icon: ShieldCheck,
            label: 'Security',
            onPress: () =>
              openInfo(
                'Security',
                'Your LaughHaus account is protected with modern authentication, encrypted tokens, and strict session isolation.'
              ),
          })}
          {renderSettingRow({
            icon: Bell,
            label: 'Notifications',
            onPress: () => toast('Notification preferences'),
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
            onPress: () => toast('Content preferences'),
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
            onPress: () => toast('Language settings'),
          })}
          {renderSettingRow({
            icon: AccessibilityIcon,
            label: 'Accessibility',
            onPress: () => toast('Accessibility options'),
          })}
          {renderSettingRow({
            icon: Database,
            label: 'Data and storage',
            onPress: () => toast('Data and storage controls'),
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
            onPress: () => toast('Opening saved collections'),
          })}
          {renderSettingRow({
            icon: Clock,
            label: 'Watch history',
            onPress: () => toast('Opening watch history'),
          })}
          {renderSettingRow({
            icon: Video,
            label: 'Creator tools',
            onPress: () => router.push('/studio' as any),
          })}
          {renderSettingRow({
            icon: Sparkles,
            label: 'Effects',
            onPress: () => toast('Effects gallery coming soon'),
          })}
          {renderSettingRow({
            icon: Wallet,
            label: 'Monetization',
            value: 'Coming soon',
            showChevron: false,
            onPress: () => toast('Monetization will launch soon'),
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
            onPress: () =>
              openInfo(
                'Safety Center',
                'LaughHaus is dedicated to providing a safe, joyful environment. You have tools to block users, filter comments, manage screen time, and report abusive content directly from any post.'
              ),
          })}
          {renderSettingRow({
            icon: HelpCircle,
            label: 'Help Center',
            onPress: () =>
              openInfo(
                'Help Center',
                'Frequently asked questions:\n\n• How do I post a video? Tap the + button in the bottom navigation.\n• How do I edit my profile? Navigate to Profile and tap Edit Profile.\n• Video upload quality? LaughHaus uses high-efficiency streaming optimized for your network connection.'
              ),
          })}
          {renderSettingRow({
            icon: LifeBuoy,
            label: 'Support',
            onPress: () =>
              openInfo(
                'Support',
                'Need direct assistance? Our team is available 24/7.\n\nEmail: support@laughhaus.com\nTwitter: @LaughHausApp\nResponse time is typically within 2 hours.'
              ),
          })}
          {renderSettingRow({
            icon: FileText,
            label: 'Legal',
            onPress: () => setLegalDoc('Terms of Service'),
          })}
          {renderSettingRow({
            icon: Info,
            label: 'About LaughHaus',
            value: APP_VERSION,
            showChevron: false,
            onPress: () =>
              openInfo(
                'About LaughHaus',
                `LaughHaus Mobile\nVersion: ${APP_VERSION}\n\nBuilt for laughter, creativity, and good vibes.\n© 2026 LaughHaus Inc.`
              ),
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

      {/* Legal Bottom Sheet */}
      <BottomSheet
        open={!!legalDoc}
        onClose={() => setLegalDoc(null)}
        title={legalDoc ?? 'Legal'}
        subtitle={legalDoc ? legalDocs[legalDoc]?.updated : undefined}
      >
        <ScrollView style={styles.legalScroll}>
          {legalDoc && legalDocs[legalDoc] && (
            <View style={styles.legalBody}>
              <Text style={[styles.legalIntro, { color: colors.ink }]}>
                {legalDocs[legalDoc].intro}
              </Text>
              {legalDocs[legalDoc].sections.map((sec, idx) => (
                <View key={idx} style={styles.legalSection}>
                  <Text style={[styles.legalHeading, { color: colors.ink }]}>
                    {sec.heading}
                  </Text>
                  <Text style={[styles.legalText, { color: colors.muted }]}>
                    {sec.body}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </BottomSheet>

      {/* Info Bottom Sheet */}
      <BottomSheet
        open={!!infoModalTitle}
        onClose={() => setInfoModalTitle(null)}
        title={infoModalTitle ?? ''}
      >
        <ScrollView style={styles.legalScroll}>
          <View style={styles.infoContent}>
            <Text style={[styles.infoBodyText, { color: colors.ink }]}>
              {infoModalBody}
            </Text>
          </View>
        </ScrollView>
      </BottomSheet>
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
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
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
  legalScroll: {
    paddingHorizontal: 16,
    maxHeight: 450,
  },
  legalBody: {
    paddingBottom: 24,
    gap: 14,
  },
  legalIntro: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  legalSection: {
    gap: 4,
    marginTop: 8,
  },
  legalHeading: {
    fontSize: 14,
    fontWeight: '700',
  },
  legalText: {
    fontSize: 13,
    lineHeight: 19,
  },
  infoContent: {
    paddingVertical: 12,
    paddingBottom: 32,
  },
  infoBodyText: {
    fontSize: 14,
    lineHeight: 22,
  },
});
