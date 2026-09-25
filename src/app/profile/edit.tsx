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
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { X, Camera } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';

export default function EditProfileScreen() {
  const { colors } = useTheme();
  const { user, setUser, toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio ?? '');
  const [website, setWebsite] = useState(user.website ?? '');
  const [avatarUri, setAvatarUri] = useState<string | undefined>(user.avatar);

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

  const handleSave = () => {
    setUser({
      ...user,
      name: name.trim() || user.name,
      bio: bio.trim(),
      website: website.trim(),
      avatar: avatarUri ?? user.avatar,
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    toast('Profile updated!');
    router.back();
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.line, paddingTop: topPadding + 6 }]}>
          <Pressable onPress={() => router.back()} style={styles.closeBtn} hitSlop={12}>
            <X size={22} color={colors.ink} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.ink }]}>Edit Profile</Text>
          <Pressable onPress={handleSave} style={styles.saveBtn}>
            <Text style={[styles.saveText, { color: colors.brand }]}>Save</Text>
          </Pressable>
        </View>

        <View style={styles.content}>
          {/* Avatar Change */}
          <Pressable onPress={handlePickAvatar} style={styles.avatarWrap}>
            <Avatar src={avatarUri} size={90} />
            <View style={[styles.cameraBadge, { backgroundColor: colors.brand }]}>
              <Camera size={14} color="#ffffff" />
            </View>
            <Text style={[styles.changePhotoText, { color: colors.brand }]}>Change photo</Text>
          </Pressable>

          {/* Form */}
          <View style={styles.form}>
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>Name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                style={[styles.input, { color: colors.ink, backgroundColor: colors.surface2 }]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>Bio</Text>
              <TextInput
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={3}
                style={[styles.textArea, { color: colors.ink, backgroundColor: colors.surface2 }]}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>Website</Text>
              <TextInput
                value={website}
                onChangeText={setWebsite}
                autoCapitalize="none"
                style={[styles.input, { color: colors.ink, backgroundColor: colors.surface2 }]}
              />
            </View>
          </View>
        </View>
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
  },
  saveText: {
    fontSize: 16,
    fontWeight: '700',
  },
  content: {
    padding: 20,
    alignItems: 'center',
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
  input: {
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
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
