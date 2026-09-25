import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import {
  Link,
  Share2,
  Repeat2,
  Bookmark,
  Download,
  EyeOff,
  Flag,
  UserX,
  VolumeX,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { BottomSheet } from '../ui/BottomSheet';
import { Avatar } from '../ui/Avatar';
import { users } from '../../data/users';
import { Video } from '../../types';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';

interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  video?: Video;
}

export function ShareSheet({ open, onClose, video }: ShareSheetProps) {
  const { colors } = useTheme();
  const { toast } = useApp();
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);

  const toggleSelect = (userId: string) => {
    setSelectedUsers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const handleAction = (label: string, actionToast: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
    toast(actionToast);
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Share to">
      <View style={{ paddingVertical: 12 }}>
        {/* Quick Send Friends Row */}
        <Text style={[styles.sectionLabel, { color: colors.muted }]}>Send to friends</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 14, paddingBottom: 16 }}
        >
          {users.map((u) => {
            const isSelected = selectedUsers.includes(u.id);
            return (
              <Pressable
                key={u.id}
                onPress={() => toggleSelect(u.id)}
                style={styles.friendCol}
              >
                <View style={{ position: 'relative' }}>
                  <Avatar src={u.avatar} size={50} ring={isSelected ? 'story' : 'none'} />
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.friendName, { color: isSelected ? colors.brand : colors.ink }]}
                >
                  {u.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Action Buttons Row */}
        <Text style={[styles.sectionLabel, { color: colors.muted, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingTop: 12 }]}>
          Share options
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 16, paddingBottom: 20 }}
        >
          <Pressable
            onPress={() => handleAction('copy', 'Link copied to clipboard')}
            style={styles.actionItem}
          >
            <View style={[styles.iconCircle, { backgroundColor: colors.surface2 }]}>
              <Link size={20} color={colors.ink} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.ink }]}>Copy link</Text>
          </Pressable>

          <Pressable
            onPress={() => handleAction('repost', 'Reposted to your profile')}
            style={styles.actionItem}
          >
            <View style={[styles.iconCircle, { backgroundColor: colors.surface2 }]}>
              <Repeat2 size={20} color={colors.ink} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.ink }]}>Repost</Text>
          </Pressable>

          <Pressable
            onPress={() => handleAction('save', 'Saved to collections')}
            style={styles.actionItem}
          >
            <View style={[styles.iconCircle, { backgroundColor: colors.surface2 }]}>
              <Bookmark size={20} color={colors.ink} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.ink }]}>Save</Text>
          </Pressable>

          <Pressable
            onPress={() => handleAction('download', 'Saving video to camera roll...')}
            style={styles.actionItem}
          >
            <View style={[styles.iconCircle, { backgroundColor: colors.surface2 }]}>
              <Download size={20} color={colors.ink} />
            </View>
            <Text style={[styles.actionLabel, { color: colors.ink }]}>Download</Text>
          </Pressable>
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

interface MoreSheetProps {
  open: boolean;
  onClose: () => void;
  video?: Video;
}

export function MoreSheet({ open, onClose, video }: MoreSheetProps) {
  const { colors } = useTheme();
  const { toast } = useApp();

  const handleAction = (message: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onClose();
    toast(message);
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Options">
      <View style={{ paddingVertical: 12, paddingHorizontal: 16, gap: 12 }}>
        <Pressable
          onPress={() => handleAction('We will show fewer videos like this')}
          style={[styles.moreRow, { borderBottomColor: colors.line }]}
        >
          <EyeOff size={20} color={colors.ink} />
          <Text style={[styles.moreText, { color: colors.ink }]}>Not interested</Text>
        </Pressable>

        <Pressable
          onPress={() => handleAction('Thank you for reporting this video')}
          style={[styles.moreRow, { borderBottomColor: colors.line }]}
        >
          <Flag size={20} color={colors.brand} />
          <Text style={[styles.moreText, { color: colors.brand }]}>Report video</Text>
        </Pressable>

        <Pressable
          onPress={() => handleAction('User muted')}
          style={[styles.moreRow, { borderBottomColor: colors.line }]}
        >
          <VolumeX size={20} color={colors.ink} />
          <Text style={[styles.moreText, { color: colors.ink }]}>Mute audio</Text>
        </Pressable>

        <Pressable
          onPress={() => handleAction('Account blocked')}
          style={[styles.moreRow, { borderBottomColor: 'transparent' }]}
        >
          <UserX size={20} color={colors.brand} />
          <Text style={[styles.moreText, { color: colors.brand }]}>Block user</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 16,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  friendCol: {
    alignItems: 'center',
    width: 58,
    gap: 4,
  },
  friendName: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  actionItem: {
    alignItems: 'center',
    width: 60,
    gap: 6,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  moreText: {
    fontSize: 15,
    fontWeight: '500',
  },
});
