import React from 'react';
import {
  View,
  Text,
  Pressable,
  Platform,
  StatusBar,
  StyleSheet,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Camera, Upload, Image as ImageIcon, Type, X } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { ensureReadableLocalFile } from '../../services/api/client';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';

export default function CreateIndexScreen() {
  const { colors } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const navigateTo = (path: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push(path as any);
  };

  const handleUploadVideo = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        toast('Gallery permission is required to upload videos');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        allowsEditing: false,
        quality: 0.85,
        videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const safeUri = await ensureReadableLocalFile(result.assets[0].uri, 'mp4');
        router.push({
          pathname: '/editor',
          params: { src: safeUri, kind: 'video' },
        });
      }
    } catch (e) {
      console.warn('Video pick error', e);
    }
  };

  const handleUploadPhoto = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        toast('Gallery permission is required to upload photos');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.9,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        router.push({
          pathname: '/create/photo',
          params: { initialImages: JSON.stringify(result.assets.map((a) => a.uri)) },
        });
      }
    } catch {
      navigateTo('/create/photo');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPadding + 6 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.ink }]}>Create</Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>
            Share something that makes someone's day.
          </Text>
        </View>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.closeBtn}
        >
          <X size={22} color={colors.ink} strokeWidth={2} />
        </Pressable>
      </View>

      {/* Options Stack */}
      <View style={styles.optionsList}>
        {/* Record Video Option (Primary Hero Red Card) */}
        <Pressable
          onPress={() => navigateTo('/camera')}
          style={({ pressed }) => [
            styles.optionCard,
            styles.primaryCard,
            { backgroundColor: colors.brand },
            pressed && { transform: [{ scale: 0.99 }] },
          ]}
        >
          <View style={styles.primaryIconBox}>
            <Camera size={20} color="#ffffff" strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.primaryTitle}>Record video</Text>
            <Text style={styles.primaryBody}>
              15 seconds to 10 minutes, with effects and sounds.
            </Text>
          </View>
        </Pressable>

        {/* Upload Video Option */}
        <Pressable
          onPress={handleUploadVideo}
          style={({ pressed }) => [
            styles.optionCard,
            styles.secondaryCard,
            { backgroundColor: colors.surface, borderColor: colors.line },
            pressed && { backgroundColor: colors.surface2 },
          ]}
        >
          <View style={[styles.secondaryIconBox, { backgroundColor: colors.surface2 }]}>
            <Upload size={20} color={colors.ink} strokeWidth={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.secondaryTitle, { color: colors.ink }]}>
              Upload video
            </Text>
            <Text style={[styles.secondaryBody, { color: colors.muted }]}>
              Bring in something you already filmed.
            </Text>
          </View>
        </Pressable>

        {/* Photo Post Option */}
        <Pressable
          onPress={handleUploadPhoto}
          style={({ pressed }) => [
            styles.optionCard,
            styles.secondaryCard,
            { backgroundColor: colors.surface, borderColor: colors.line },
            pressed && { backgroundColor: colors.surface2 },
          ]}
        >
          <View style={[styles.secondaryIconBox, { backgroundColor: colors.surface2 }]}>
            <ImageIcon size={20} color={colors.ink} strokeWidth={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.secondaryTitle, { color: colors.ink }]}>
              Photo post
            </Text>
            <Text style={[styles.secondaryBody, { color: colors.muted }]}>
              One image or a carousel with filters and tags.
            </Text>
          </View>
        </Pressable>

        {/* Meme Option */}
        <Pressable
          onPress={() => navigateTo('/create/meme')}
          style={({ pressed }) => [
            styles.optionCard,
            styles.secondaryCard,
            { backgroundColor: colors.surface, borderColor: colors.line },
            pressed && { backgroundColor: colors.surface2 },
          ]}
        >
          <View style={[styles.secondaryIconBox, { backgroundColor: colors.surface2 }]}>
            <Type size={20} color={colors.ink} strokeWidth={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.secondaryTitle, { color: colors.ink }]}>
              Meme
            </Text>
            <Text style={[styles.secondaryBody, { color: colors.muted }]}>
              Start from a template or your own image.
            </Text>
          </View>
        </Pressable>
      </View>

      {/* Footer link to drafts/content */}
      <View style={styles.footer}>
        <Pressable
          onPress={() => {
            router.push('/studio' as any);
          }}
          style={({ pressed }) => [
            styles.draftsBtn,
            { backgroundColor: colors.surface },
            pressed && { backgroundColor: colors.surface2 },
          ]}
        >
          <Text style={[styles.draftsText, { color: colors.ink }]}>
            Drafts and published content
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 16 : 8,
    paddingBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 4,
  },
  closeBtn: {
    padding: 6,
    marginTop: 2,
  },
  optionsList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 20,
    gap: 16,
  },
  primaryCard: {
    shadowColor: '#e51b2b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 3,
  },
  primaryIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  primaryBody: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 13,
    marginTop: 3,
    lineHeight: 18,
  },
  secondaryCard: {
    borderWidth: 1,
  },
  secondaryIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBody: {
    fontSize: 13,
    marginTop: 3,
    lineHeight: 18,
  },
  footer: {
    marginTop: 'auto',
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
  },
  draftsBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftsText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
