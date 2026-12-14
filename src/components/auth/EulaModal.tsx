import React from 'react';
import { View, Text, ScrollView, Pressable, Modal, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShieldCheck, X } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';

interface EulaModalProps {
  visible: boolean;
  onClose: () => void;
  onAccept?: () => void;
}

export function EulaModal({ visible, onClose, onAccept }: EulaModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.bg }]}>
          <View style={[styles.header, { borderBottomColor: colors.line }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={20} color={colors.brand} />
              <Text style={[styles.title, { color: colors.ink }]}>Terms of Use & EULA</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={12} style={{ padding: 4 }}>
              <X size={20} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 24 }}>
            <Text style={[styles.heading, { color: colors.ink }]}>
              1. Zero Tolerance for Objectionable Content & Abuse
            </Text>
            <Text style={[styles.para, { color: colors.muted }]}>
              LaughHaus has a strict zero-tolerance policy toward objectionable content and abusive users.
              You may not post, share, or send content that contains hate speech, harassment, bullying,
              threats, violence, sexually explicit material, illegal activity, or spam.
            </Text>

            <Text style={[styles.heading, { color: colors.ink }]}>
              2. Content Moderation & 24-Hour Enforcement
            </Text>
            <Text style={[styles.para, { color: colors.muted }]}>
              We use automated content filtering and human review to keep LaughHaus safe. Users can
              flag/report any objectionable video, comment, or account directly inside the app. Our
              moderation team reviews and acts on all objectionable content reports within 24 hours by
              removing the offending content and ejecting the user who provided it.
            </Text>

            <Text style={[styles.heading, { color: colors.ink }]}>
              3. Blocking Abusive Users
            </Text>
            <Text style={[styles.para, { color: colors.muted }]}>
              You may block any user at any time from any video menu or user profile. Blocking a user
              immediately removes all of their content from your feed and automatically notifies our
              moderation team for review.
            </Text>

            <Text style={[styles.heading, { color: colors.ink }]}>
              4. User Responsibility & Account Termination
            </Text>
            <Text style={[styles.para, { color: colors.muted }]}>
              You are solely responsible for the content you upload and share. Violating these Terms
              will result in immediate content removal and permanent account suspension or termination.
              You may also delete your account at any time from Settings → Account.
            </Text>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.line, paddingBottom: Math.max(insets.bottom, 14) }]}>
            {onAccept ? (
              <Pressable
                onPress={() => {
                  onAccept();
                  onClose();
                }}
                style={[styles.acceptBtn, { backgroundColor: colors.brand }]}
              >
                <Text style={styles.acceptText}>I Agree to Terms & EULA</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={onClose}
                style={[styles.acceptBtn, { backgroundColor: colors.brand }]}
              >
                <Text style={styles.acceptText}>Close</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '82%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
  },
  body: {
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  heading: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 4,
  },
  para: {
    fontSize: 13,
    lineHeight: 19,
  },
  footer: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  acceptBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
