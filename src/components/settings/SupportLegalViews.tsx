import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Linking,
} from 'react-native';
import {
  ChevronRight,
  ShieldCheck,
  BookOpen,
  Ban,
  FileText,
  MessageSquare,
  Search,
  CheckCircle2,
  Sparkles,
  Camera,
  Coins,
  ExternalLink,
} from 'lucide-react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';
import { APP_VERSION, WEBSITE_NAME } from '../../data/brand';
import { legalDocs } from '../../data/legal';
import { BottomSheet } from '../ui/BottomSheet';
import { SettingsHeader } from './SettingsHeader';

// ==========================================
// 1. SAFETY CENTER VIEW
// ==========================================
interface SafetyCenterViewProps {
  onBack: () => void;
  onOpenSupport: () => void;
}

export function SafetyCenterView({ onBack, onOpenSupport }: SafetyCenterViewProps) {
  const { colors } = useTheme();
  const [selectedDoc, setSelectedDoc] = useState<string | null>(null);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <SettingsHeader title="Safety Center" onBack={onBack} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Welcoming Banner */}
        <View style={[styles.safetyBanner, { backgroundColor: colors.surface }]}>
          <ShieldCheck size={28} color={colors.brand} />
          <Text style={[styles.safetyBannerTitle, { color: colors.ink }]}>
            A place that stays welcoming
          </Text>
          <Text style={[styles.safetyBannerText, { color: colors.muted }]}>
            LaughHaus works best when everyone feels comfortable and respected. Here are the
            standards that keep our community joyful and safe.
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.muted }]}>SAFETY & GUIDELINES</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Pressable
            onPress={() => setSelectedDoc('Community Guidelines')}
            style={[styles.row, { borderBottomColor: colors.line }]}
          >
            <View style={styles.rowLeft}>
              <BookOpen size={18} color={colors.ink} />
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Community Guidelines</Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>

          <Pressable
            onPress={() => setSelectedDoc('Safety Guidelines')}
            style={[styles.row, { borderBottomColor: colors.line }]}
          >
            <View style={styles.rowLeft}>
              <ShieldCheck size={18} color={colors.ink} />
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Safety Guidelines</Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>

          <Pressable
            onPress={() => setSelectedDoc('Blocking and restricting')}
            style={[styles.row, { borderBottomColor: colors.line }]}
          >
            <View style={styles.rowLeft}>
              <Ban size={18} color={colors.ink} />
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Blocking and restricting</Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>

          <Pressable
            onPress={() => setSelectedDoc('Privacy Policy')}
            style={styles.row}
          >
            <View style={styles.rowLeft}>
              <FileText size={18} color={colors.ink} />
              <Text style={[styles.rowLabel, { color: colors.ink }]}>Content & data safety</Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
        </View>

        {/* Report to Support */}
        <Pressable
          onPress={onOpenSupport}
          style={({ pressed }) => [
            styles.actionCardBtn,
            { backgroundColor: colors.surface, borderColor: colors.line },
            pressed && { opacity: 0.8 },
          ]}
        >
          <MessageSquare size={20} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.actionCardTitle, { color: colors.ink }]}>Report a problem</Text>
            <Text style={[styles.actionCardSub, { color: colors.muted }]}>
              Report abusive content, harassment, or safety concerns directly to our team.
            </Text>
          </View>
          <ChevronRight size={18} color={colors.muted} />
        </Pressable>
      </ScrollView>

      {/* Doc Viewer Modal */}
      <BottomSheet
        open={Boolean(selectedDoc)}
        onClose={() => setSelectedDoc(null)}
        title={selectedDoc || ''}
      >
        {selectedDoc && legalDocs[selectedDoc] && (
          <ScrollView style={{ paddingHorizontal: 20, maxHeight: 420 }}>
            <Text style={[styles.docIntro, { color: colors.ink }]}>
              {legalDocs[selectedDoc].intro}
            </Text>
            {legalDocs[selectedDoc].sections.map((sec, i) => (
              <View key={i} style={{ marginBottom: 14 }}>
                <Text style={[styles.docHeading, { color: colors.ink }]}>{sec.heading}</Text>
                <Text style={[styles.docBody, { color: colors.muted }]}>{sec.body}</Text>
              </View>
            ))}
          </ScrollView>
        )}
      </BottomSheet>
    </View>
  );
}

// ==========================================
// 2. HELP CENTER VIEW
// ==========================================
interface HelpCenterViewProps {
  onBack: () => void;
  onOpenSupport: () => void;
}

const FAQS = [
  {
    q: 'How do I upload a video?',
    a: 'Tap the red + button in the bottom navigation bar to record or upload a video up to 10 minutes from your library.',
  },
  {
    q: 'Why is my video processing?',
    a: 'High-resolution videos are encoded across multiple bandwidths to ensure instant, buffer-free playback on all mobile devices.',
  },
  {
    q: 'How do I edit my profile?',
    a: 'Go to your Profile tab and tap "Edit Profile" to change your name, username, bio, and profile picture.',
  },
  {
    q: 'How do I delete or deactivate my account?',
    a: 'Go to Settings → Account → Deactivate or Delete Account. Deleting is permanently completed after 30 days.',
  },
  {
    q: 'How does the For You algorithm work?',
    a: 'Recommendations learn from what you watch, like, comment, and share. You can customize topics in Content Preferences.',
  },
];

export function HelpCenterView({ onBack, onOpenSupport }: HelpCenterViewProps) {
  const { colors } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const filteredFaqs = FAQS.filter(
    (item) =>
      item.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.a.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <SettingsHeader title="Help Center" onBack={onBack} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Search */}
        <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Search size={18} color={colors.muted} />
          <TextInput
            placeholder="Search questions..."
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, { color: colors.ink }]}
          />
        </View>

        {/* FAQs */}
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>FREQUENTLY ASKED QUESTIONS</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {filteredFaqs.map((faq, idx) => {
            const isExpanded = expandedIndex === idx;
            const isLast = idx === filteredFaqs.length - 1;
            return (
              <View
                key={faq.q}
                style={[
                  !isLast && { borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setExpandedIndex(isExpanded ? null : idx);
                  }}
                  style={styles.faqHeader}
                >
                  <Text style={[styles.faqQuestion, { color: colors.ink, flex: 1 }]}>{faq.q}</Text>
                  <ChevronRight
                    size={16}
                    color={colors.muted}
                    style={{ transform: [{ rotate: isExpanded ? '90deg' : '0deg' }] }}
                  />
                </Pressable>
                {isExpanded && (
                  <View style={styles.faqBody}>
                    <Text style={[styles.faqAnswer, { color: colors.muted }]}>{faq.a}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Need more help button */}
        <View style={{ marginTop: 24 }}>
          <Text style={[styles.contactHelpText, { color: colors.muted }]}>
            Can’t find what you’re looking for?
          </Text>
          <Pressable
            onPress={onOpenSupport}
            style={[styles.contactSupportBtn, { backgroundColor: colors.brand }]}
          >
            <MessageSquare size={18} color="#ffffff" />
            <Text style={styles.contactSupportBtnText}>Contact Support</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

// ==========================================
// 3. SUPPORT / REPORT A PROBLEM VIEW
// ==========================================
interface SupportViewProps {
  onBack: () => void;
}

const CATEGORIES = ['Videos & Uploads', 'Account & Login', 'Community & Safety', 'Bug Report', 'Other'];

export function SupportView({ onBack }: SupportViewProps) {
  const { colors } = useTheme();
  const { toast } = useApp();

  const [category, setCategory] = useState(CATEGORIES[0]);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);

  const handleSubmit = () => {
    if (!subject.trim() || !description.trim()) {
      toast('Please enter a subject and description');
      return;
    }
    setSubmitting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setTimeout(() => {
      const generated = Math.floor(10000 + Math.random() * 90000).toString();
      setTicketId(generated);
      setSubmitting(false);
      toast('Ticket submitted successfully');
    }, 700);
  };

  if (ticketId) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <SettingsHeader title="Support" onBack={onBack} />

        <View style={styles.successBox}>
          <CheckCircle2 size={56} color="#16a34a" />
          <Text style={[styles.successTitle, { color: colors.ink }]}>Ticket #{ticketId} Created</Text>
          <Text style={[styles.successText, { color: colors.muted }]}>
            Our team has received your report. We typically reply within 2 hours to your registered
            email and inbox.
          </Text>
          <Text style={[styles.successContact, { color: colors.brand }]}>support@{WEBSITE_NAME}</Text>
          <Pressable
            onPress={onBack}
            style={[styles.doneBtn, { backgroundColor: colors.brand }]}
          >
            <Text style={styles.doneBtnText}>Return to Settings</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <SettingsHeader title="Report a problem" onBack={onBack} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <Text style={[styles.inputLabel, { color: colors.ink }]}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
          {CATEGORIES.map((cat) => {
            const isSelected = category === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={[
                  styles.categoryPill,
                  {
                    backgroundColor: isSelected ? colors.brand : colors.surface,
                    borderColor: isSelected ? colors.brand : colors.line,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.categoryPillText,
                    { color: isSelected ? '#ffffff' : colors.ink },
                    isSelected && { fontWeight: '700' },
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={[styles.inputLabel, { color: colors.ink }]}>Subject</Text>
        <TextInput
          placeholder="Brief summary of the issue"
          placeholderTextColor={colors.muted}
          value={subject}
          onChangeText={setSubject}
          style={[styles.input, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line }]}
        />

        <Text style={[styles.inputLabel, { color: colors.ink }]}>Description</Text>
        <TextInput
          multiline
          numberOfLines={5}
          placeholder="Describe what happened and how we can help..."
          placeholderTextColor={colors.muted}
          value={description}
          onChangeText={setDescription}
          style={[
            styles.multilineInput,
            { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        />

        <Text style={[styles.emailHint, { color: colors.muted }]}>
          Replies will be sent to your registered account and support@{WEBSITE_NAME}.
        </Text>

        <Pressable
          onPress={handleSubmit}
          disabled={submitting}
          style={[styles.submitTicketBtn, { backgroundColor: colors.brand }]}
        >
          {submitting ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <Text style={styles.submitTicketBtnText}>Submit ticket</Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

// ==========================================
// 4. LEGAL VIEW
// ==========================================
interface LegalViewProps {
  onBack: () => void;
}

const LEGAL_LINKS: Record<string, string> = {
  'Terms of Service': 'https://www.laughhaus.me/legal/terms',
  'Privacy Policy': 'https://www.laughhaus.me/legal/privacy',
  'Account Deletion': 'https://www.laughhaus.me/account-deletion',
};

const LEGAL_KEYS = [
  'Terms of Service',
  'Privacy Policy',
  'Community Guidelines',
  'Copyright Policy',
  'Cookie Policy',
  'Safety Guidelines',
  'Account Deletion',
  'Licenses',
];

export function LegalView({ onBack }: LegalViewProps) {
  const { colors } = useTheme();
  const [activeDocKey, setActiveDocKey] = useState<string | null>(null);

  const handleSelectDoc = (key: string) => {
    if (key === 'Account Deletion') {
      Linking.openURL('https://www.laughhaus.me/account-deletion').catch(() => {});
      return;
    }
    setActiveDocKey(key);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <SettingsHeader title="Legal" onBack={onBack} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <Text style={[styles.sectionTitle, { color: colors.muted }]}>POLICIES & TERMS</Text>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {LEGAL_KEYS.map((key, idx) => {
            const isLast = idx === LEGAL_KEYS.length - 1;
            const hasWebLink = Boolean(LEGAL_LINKS[key]);
            return (
              <Pressable
                key={key}
                onPress={() => handleSelectDoc(key)}
                style={[
                  styles.row,
                  !isLast && { borderBottomColor: colors.line, borderBottomWidth: StyleSheet.hairlineWidth },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowLabel, { color: colors.ink }]}>{key}</Text>
                  {hasWebLink && (
                    <Text style={[styles.rowSub, { color: colors.muted }]}>
                      {key === 'Account Deletion' ? 'laughhaus.me/account-deletion' : 'Official document on laughhaus.me'}
                    </Text>
                  )}
                </View>
                {key === 'Account Deletion' ? (
                  <ExternalLink size={16} color={colors.brand} />
                ) : (
                  <ChevronRight size={18} color={colors.muted} />
                )}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.legalFooter}>
          <Pressable
            onPress={() => Linking.openURL('https://www.laughhaus.me').catch(() => {})}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}
          >
            <Text style={[styles.legalFooterText, { color: colors.brand, fontWeight: '600' }]}>
              Visit official website: {WEBSITE_NAME}
            </Text>
            <ExternalLink size={14} color={colors.brand} />
          </Pressable>
          <Text style={[styles.legalFooterSub, { color: colors.muted }]}>
            Questions: legal@{WEBSITE_NAME}
          </Text>
        </View>
      </ScrollView>

      {/* Doc Modal */}
      <BottomSheet
        open={Boolean(activeDocKey)}
        onClose={() => setActiveDocKey(null)}
        title={activeDocKey || ''}
      >
        {activeDocKey && legalDocs[activeDocKey] && (
          <ScrollView style={{ paddingHorizontal: 20, maxHeight: 420 }}>
            {LEGAL_LINKS[activeDocKey] && (
              <Pressable
                onPress={() => Linking.openURL(LEGAL_LINKS[activeDocKey]).catch(() => {})}
                style={[styles.openWebBtn, { backgroundColor: colors.brand }]}
              >
                <ExternalLink size={15} color="#ffffff" />
                <Text style={styles.openWebBtnText}>Open {activeDocKey} on laughhaus.me</Text>
              </Pressable>
            )}

            <Text style={[styles.docIntro, { color: colors.ink }]}>
              {legalDocs[activeDocKey].intro}
            </Text>
            {legalDocs[activeDocKey].sections.map((sec, i) => (
              <View key={i} style={{ marginBottom: 14 }}>
                <Text style={[styles.docHeading, { color: colors.ink }]}>{sec.heading}</Text>
                <Text style={[styles.docBody, { color: colors.muted }]}>{sec.body}</Text>
              </View>
            ))}
          </ScrollView>
        )}
      </BottomSheet>
    </View>
  );
}

// ==========================================
// 5. ABOUT MODAL
// ==========================================
interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  const { colors } = useTheme();
  return (
    <BottomSheet open={open} onClose={onClose} title="About LaughHaus">
      <View style={{ alignItems: 'center', paddingHorizontal: 20, paddingBottom: 24, paddingTop: 8 }}>
        <Text style={[styles.aboutTitle, { color: colors.ink }]}>LaughHaus</Text>
        <Text style={[styles.aboutVersion, { color: colors.brand }]}>Version {APP_VERSION}</Text>
        <Text style={[styles.aboutTagline, { color: colors.muted }]}>Where Everyone Comes to Laugh.</Text>

        <View style={[styles.aboutCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text style={[styles.aboutDesc, { color: colors.ink }]}>
            A modern entertainment platform for discovering, creating, and sharing joyous moments that
            make the world smile.
          </Text>
          <Pressable onPress={() => Linking.openURL('https://www.laughhaus.me').catch(() => {})}>
            <Text style={[styles.aboutWebsite, { color: colors.brand }]}>{WEBSITE_NAME}</Text>
          </Pressable>
          <Text style={[styles.aboutCopy, { color: colors.muted }]}>© 2026 LaughHaus Inc. All rights reserved.</Text>
        </View>

        {/* Legal Quick Links */}
        <View style={styles.aboutLinksRow}>
          <Pressable onPress={() => Linking.openURL('https://www.laughhaus.me/legal/terms').catch(() => {})}>
            <Text style={[styles.aboutLinkText, { color: colors.brand }]}>Terms</Text>
          </Pressable>
          <Text style={{ color: colors.muted, marginHorizontal: 6 }}>·</Text>
          <Pressable onPress={() => Linking.openURL('https://www.laughhaus.me/legal/privacy').catch(() => {})}>
            <Text style={[styles.aboutLinkText, { color: colors.brand }]}>Privacy</Text>
          </Pressable>
          <Text style={{ color: colors.muted, marginHorizontal: 6 }}>·</Text>
          <Pressable onPress={() => Linking.openURL('https://www.laughhaus.me/account-deletion').catch(() => {})}>
            <Text style={[styles.aboutLinkText, { color: colors.brand }]}>Delete Account</Text>
          </Pressable>
        </View>
      </View>
    </BottomSheet>
  );
}

// ==========================================
// 6. MONETIZATION MODAL
// ==========================================
interface MonetizationModalProps {
  open: boolean;
  onClose: () => void;
}

export function MonetizationModal({ open, onClose }: MonetizationModalProps) {
  const { colors } = useTheme();
  return (
    <BottomSheet open={open} onClose={onClose} title="Creator Monetization">
      <View style={{ paddingHorizontal: 20, paddingBottom: 24, paddingTop: 8 }}>
        <View style={styles.comingSoonHeader}>
          <Coins size={36} color={colors.brand} />
          <View style={[styles.comingSoonBadge, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
            <Text style={[styles.comingSoonBadgeText, { color: colors.brand }]}>Coming Soon</Text>
          </View>
        </View>

        <Text style={[styles.monetizationTitle, { color: colors.ink }]}>Turn Laughs into Rewards</Text>
        <Text style={[styles.monetizationDesc, { color: colors.muted }]}>
          We are launching monetization programs for top humor and entertainment creators:
        </Text>

        <View style={[styles.benefitRow, { borderBottomColor: colors.line }]}>
          <Sparkles size={20} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.benefitTitle, { color: colors.ink }]}>Creator Rewards Fund</Text>
            <Text style={[styles.benefitSub, { color: colors.muted }]}>Earn revenue based on verified engagement.</Text>
          </View>
        </View>

        <View style={[styles.benefitRow, { borderBottomColor: colors.line }]}>
          <Coins size={20} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.benefitTitle, { color: colors.ink }]}>Virtual Laugh Gifts</Text>
            <Text style={[styles.benefitSub, { color: colors.muted }]}>Receive direct tips and gifts from viewers.</Text>
          </View>
        </View>

        <View style={styles.benefitRow}>
          <ExternalLink size={20} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.benefitTitle, { color: colors.ink }]}>Brand Marketplace</Text>
            <Text style={[styles.benefitSub, { color: colors.muted }]}>Connect with verified brand sponsorships.</Text>
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}

// ==========================================
// 7. EFFECTS MODAL
// ==========================================
interface EffectsModalProps {
  open: boolean;
  onClose: () => void;
}

const EFFECTS = [
  { name: 'Soft Glow', uses: '4.2M uses' },
  { name: 'Retro 8mm', uses: '2.8M uses' },
  { name: 'Split Frame', uses: '1.1M uses' },
  { name: 'Slow Shutter', uses: '904K uses' },
  { name: 'Warm Film', uses: '3.4M uses' },
  { name: 'Crisp Pop', uses: '612K uses' },
];

export function EffectsModal({ open, onClose }: EffectsModalProps) {
  const { colors } = useTheme();

  const handleTryInCamera = () => {
    onClose();
    router.push('/camera' as any);
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Effects Catalogue">
      <View style={{ paddingHorizontal: 20, paddingBottom: 24, paddingTop: 4 }}>
        {EFFECTS.map((eff) => (
          <View key={eff.name} style={[styles.effectRow, { borderBottomColor: colors.line }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[styles.effectIconCircle, { backgroundColor: colors.surface2 }]}>
                <Sparkles size={16} color={colors.brand} />
              </View>
              <View>
                <Text style={[styles.effectName, { color: colors.ink }]}>{eff.name}</Text>
                <Text style={[styles.effectUses, { color: colors.muted }]}>{eff.uses}</Text>
              </View>
            </View>

            <Pressable
              onPress={handleTryInCamera}
              style={[styles.tryBtn, { backgroundColor: colors.surface, borderColor: colors.line }]}
            >
              <Camera size={14} color={colors.brand} />
              <Text style={[styles.tryBtnText, { color: colors.ink }]}>Try</Text>
            </Pressable>
          </View>
        ))}
      </View>
    </BottomSheet>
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
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowLabel: { fontSize: 15, fontWeight: '600' },
  safetyBanner: {
    padding: 18,
    borderRadius: 16,
    marginBottom: 8,
    gap: 8,
  },
  safetyBannerTitle: { fontSize: 17, fontWeight: '700' },
  safetyBannerText: { fontSize: 13, lineHeight: 18 },
  actionCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 20,
  },
  actionCardTitle: { fontSize: 15, fontWeight: '700' },
  actionCardSub: { fontSize: 12, lineHeight: 16, marginTop: 2 },
  docIntro: { fontSize: 15, fontWeight: '600', marginBottom: 16, lineHeight: 22 },
  docHeading: { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  docBody: { fontSize: 13, lineHeight: 18 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 15 },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  faqQuestion: { fontSize: 14, fontWeight: '600', paddingRight: 8 },
  faqBody: { paddingHorizontal: 16, paddingBottom: 14 },
  faqAnswer: { fontSize: 13, lineHeight: 19 },
  contactHelpText: { textAlign: 'center', fontSize: 13, marginBottom: 10 },
  contactSupportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 14,
  },
  contactSupportBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  inputLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 12 },
  categoryPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  categoryPillText: { fontSize: 13 },
  input: {
    height: 46,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    borderWidth: 1,
  },
  multilineInput: {
    height: 110,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    borderWidth: 1,
    textAlignVertical: 'top',
  },
  emailHint: { fontSize: 12, marginTop: 8, marginBottom: 20 },
  submitTicketBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitTicketBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  successBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  successTitle: { fontSize: 20, fontWeight: '800', marginTop: 16, marginBottom: 8 },
  successText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  successContact: { fontSize: 14, fontWeight: '700', marginTop: 10, marginBottom: 24 },
  doneBtn: {
    paddingHorizontal: 28,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  legalFooter: { alignItems: 'center', marginTop: 32, gap: 4 },
  legalFooterText: { fontSize: 13, fontWeight: '600' },
  legalFooterSub: { fontSize: 12 },
  aboutTitle: { fontSize: 24, fontWeight: '800' },
  aboutVersion: { fontSize: 14, fontWeight: '700', marginTop: 2 },
  aboutTagline: { fontSize: 13, marginTop: 4, marginBottom: 20 },
  aboutCard: { width: '100%', padding: 18, borderRadius: 16, borderWidth: 1, alignItems: 'center', gap: 10 },
  aboutDesc: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  aboutWebsite: { fontSize: 14, fontWeight: '700' },
  aboutCopy: { fontSize: 11, textAlign: 'center' },
  comingSoonHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  comingSoonBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  comingSoonBadgeText: { fontSize: 12, fontWeight: '700' },
  monetizationTitle: { fontSize: 18, fontWeight: '800', marginBottom: 6 },
  monetizationDesc: { fontSize: 13, lineHeight: 18, marginBottom: 16 },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  benefitTitle: { fontSize: 14, fontWeight: '700' },
  benefitSub: { fontSize: 12, marginTop: 2 },
  effectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  effectIconCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  effectName: { fontSize: 15, fontWeight: '600' },
  effectUses: { fontSize: 12, marginTop: 2 },
  tryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  tryBtnText: { fontSize: 13, fontWeight: '600' },
  rowSub: { fontSize: 11, marginTop: 2 },
  openWebBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  openWebBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  aboutLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  aboutLinkText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
