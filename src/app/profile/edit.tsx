import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { X, Camera, AlertCircle } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Avatar } from '../../components/ui/Avatar';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp, formatBackendUser } from '../../contexts/AppContext';
import { api } from '../../services/api/client';

export default function EditProfileScreen() {
  const { colors } = useTheme();
  const { user, setUser, toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ? user.username.replace(/^@+/, '') : '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [website, setWebsite] = useState(user.website ?? '');
  const [avatarUri, setAvatarUri] = useState<string | undefined>(user.avatar);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePickAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      setAvatarUri(result.assets[0].uri);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const handleSave = async () => {
    if (saving) return;

    const cleanUsername = username.trim().toLowerCase().replace(/^@+/, '');
    if (!cleanUsername || cleanUsername.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (!/^[a-z0-9_.]+$/.test(cleanUsername)) {
      setError('Username can only contain letters, numbers, underscores, and dots.');
      return;
    }

    setError(null);
    setSaving(true);

    try {
      // Permanently upload local avatar image to backend Media table before saving profile
      let finalAvatar = avatarUri ?? user.avatar;
      if (
        finalAvatar &&
        (finalAvatar.startsWith('file://') || finalAvatar.startsWith('content://'))
      ) {
        const uploaded = await api.uploadAvatar(finalAvatar);
        if (uploaded?.avatar) {
          finalAvatar = uploaded.avatar;
        }
      }

      const updated = await api.updateProfile({
        name: name.trim() || user.name,
        username: cleanUsername,
        bio: bio.trim(),
        website: website.trim(),
        avatar: finalAvatar,
      });

      // Update state in AppContext and persistent storage
      setUser(formatBackendUser(updated));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      toast('Profile updated!');
      router.back();
    } catch (err: any) {
      setError(err?.message || 'Failed to update profile. Please try again.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 6 }]}>
          <Pressable onPress={() => router.back()} style={styles.closeBtn} hitSlop={12} disabled={saving}>
            <X size={22} color={colors.ink} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.ink }]}>Edit Profile</Text>
          <Pressable onPress={handleSave} style={styles.saveBtn} disabled={saving} hitSlop={12}>
            {saving ? (
              <ActivityIndicator size="small" color={colors.brand} />
            ) : (
              <Text style={[styles.saveText, { color: colors.brand }]}>Save</Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {/* Error Banner */}
          {error && (
            <View style={[styles.errorBox, { backgroundColor: colors.brand + '15', borderColor: colors.brand }]}>
              <AlertCircle size={18} color={colors.brand} />
              <Text style={[styles.errorText, { color: colors.brand }]}>{error}</Text>
            </View>
          )}

          {/* Avatar Change */}
          <Pressable onPress={handlePickAvatar} style={styles.avatarWrap} disabled={saving}>
            <Avatar src={avatarUri} size={90} />
            <View style={[styles.cameraBadge, { backgroundColor: colors.brand }]}>
              <Camera size={14} color="#ffffff" />
            </View>
            <Text style={[styles.changePhotoText, { color: colors.brand }]}>Change photo</Text>
          </Pressable>

          {/* Form */}
          <View style={styles.form}>
            {/* Name */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>Name</Text>
              <TextInput
                value={name}
                onChangeText={(val) => {
                  setName(val);
                  if (error) setError(null);
                }}
                placeholder="Your display name"
                placeholderTextColor={colors.muted}
                style={[styles.input, { color: colors.ink, backgroundColor: colors.surface2 }]}
              />
            </View>

            {/* Username */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>Username</Text>
              <View style={[styles.inputRow, { backgroundColor: colors.surface2 }]}>
                <Text style={[styles.atSign, { color: colors.muted }]}>@</Text>
                <TextInput
                  value={username}
                  onChangeText={(val) => {
                    setUsername(val.toLowerCase().replace(/[^a-z0-9_.]/g, ''));
                    if (error) setError(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="username"
                  placeholderTextColor={colors.muted}
                  style={[styles.inputRowText, { color: colors.ink }]}
                />
              </View>
              <Text style={[styles.fieldHint, { color: colors.muted }]}>
                laughhaus.me/@{username || 'username'}
              </Text>
            </View>

            {/* Bio */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelWithCount}>
                <Text style={[styles.fieldLabel, { color: colors.muted }]}>Bio</Text>
                <Text style={[styles.charCount, { color: colors.muted }]}>{bio.length}/150</Text>
              </View>
              <TextInput
                value={bio}
                onChangeText={(val) => {
                  if (val.length <= 150) setBio(val);
                }}
                multiline
                numberOfLines={3}
                placeholder="Tell the community about yourself"
                placeholderTextColor={colors.muted}
                style={[styles.textArea, { color: colors.ink, backgroundColor: colors.surface2 }]}
              />
            </View>

            {/* Website */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>Website</Text>
              <TextInput
                value={website}
                onChangeText={setWebsite}
                autoCapitalize="none"
                placeholder="https://yourlink.com"
                placeholderTextColor={colors.muted}
                style={[styles.input, { color: colors.ink, backgroundColor: colors.surface2 }]}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  saveBtn: {
    padding: 6,
    minWidth: 44,
    alignItems: 'flex-end',
  },
  saveText: {
    fontSize: 16,
    fontWeight: '700',
  },
  content: {
    padding: 20,
    alignItems: 'center',
  },
  errorBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  avatarWrap: {
    alignItems: 'center',
    position: 'relative',
    marginBottom: 24,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 24,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  changePhotoText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
  },
  form: {
    width: '100%',
    gap: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  labelWithCount: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  charCount: {
    fontSize: 11,
  },
  fieldHint: {
    fontSize: 12,
    paddingHorizontal: 2,
  },
  input: {
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  atSign: {
    fontSize: 15,
    fontWeight: '600',
    marginRight: 2,
  },
  inputRowText: {
    flex: 1,
    height: '100%',
    fontSize: 14,
  },
  textArea: {
    height: 80,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingTop: 10,
    fontSize: 14,
    textAlignVertical: 'top',
  },
});
