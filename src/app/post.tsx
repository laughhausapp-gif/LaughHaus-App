import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  StatusBar,
  Switch,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AtSign,
  ChevronRight,
  CircleDashed,
  Globe,
  Hash,
  Layers,
  LayoutGrid,
  MapPin,
  Settings,
  UploadCloud,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { MediaCanvas } from '../components/media/MediaCanvas';
import { BottomSheet } from '../components/ui/BottomSheet';
import { defaultEdit } from '../data/mediaFilters';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import { EditedMedia, EffectId } from '../types/media';
import { api } from '../services/api/client';

type Destination = 'feed' | 'story' | 'both';

const destinations: {
  key: Destination;
  icon: any;
  title: string;
  body: string;
}[] = [
  {
    key: 'feed',
    icon: LayoutGrid,
    title: 'Feed',
    body: 'Stays on your profile and can reach For You.',
  },
  {
    key: 'story',
    icon: CircleDashed,
    title: 'Story',
    body: 'Visible to followers for 24 hours.',
  },
  {
    key: 'both',
    icon: Layers,
    title: 'Feed and story',
    body: 'Post it everywhere at once.',
  },
];

const destinationMessages: Record<Destination, string> = {
  feed: 'Posted to your feed',
  story: 'Shared to your story',
  both: 'Posted to your feed and story',
};

const permissionKeys = [
  'Allow comments',
  'Allow reposts',
  'Allow downloads',
  'Allow Duet',
  'Allow Stitch',
] as const;

export default function PostCreateScreen() {
  const { colors } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const params = useLocalSearchParams<{
    src?: string;
    kind?: 'video' | 'photo';
    filter?: string;
    effect?: string;
  }>();

  const isDetectedPhoto =
    params.kind === 'photo' ||
    (params.src
      ? /\.(jpe?g|png|webp|heic|gif)(\?|$)/i.test(params.src) ||
        params.src.includes('images.unsplash.com') ||
        params.src.startsWith('data:image/')
      : false);

  const media: EditedMedia = {
    src: params.src || '',
    kind: isDetectedPhoto ? 'photo' : (params.kind || 'video'),
    edit: {
      ...defaultEdit,
      filter: params.filter || 'Original',
      effect: (params.effect as EffectId) || 'none',
    },
  };

  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState('');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [permissions, setPermissions] = useState<Record<string, boolean>>({
    'Allow comments': true,
    'Allow reposts': true,
    'Allow downloads': false,
    'Allow Duet': true,
    'Allow Stitch': true,
  });

  const [chooserOpen, setChooserOpen] = useState(false);
  const [destination, setDestination] = useState<Destination>('feed');

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setIsKeyboardVisible(true)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setIsKeyboardVisible(false)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const startPublish = async (target: Destination) => {
    Keyboard.dismiss();
    setChooserOpen(false);
    setDestination(target);

    const token = await api.getAuthToken();
    if (!token) {
      toast('Please sign in to publish your post');
      router.push('/login' as any);
      return;
    }

    if (!media.src) {
      toast('No media selected to publish');
      return;
    }

    setUploading(true);
    setProgress(10);
    setUploadStatus('Preparing video...');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    try {
      if (media.kind === 'video') {
        setUploadStatus('Uploading to Cloudflare CDN...');
        // 1. Upload video directly to Cloudflare Stream CDN with real progress
        const cfResult = await api.uploadVideoToCloudflare(media.src, (pct) => {
          setProgress(pct);
          if (pct >= 90) {
            setUploadStatus('Finalizing video...');
          }
        });

        setUploadStatus('Publishing post...');
        setProgress(97);

        // 2. Publish video metadata (caption, edit filters, permissions)
        await api.publishVideo(cfResult.videoId, {
          caption,
          destination: target,
          mediaEdit: media.edit,
          allowComments: permissions['Allow comments'],
          allowDuet: permissions['Allow Duet'],
          allowStitch: permissions['Allow Stitch'],
        });
      } else {
        // Photos: upload directly to server
        setUploadStatus('Uploading photo...');
        setProgress(50);
        await api.uploadMediaFile(media.src, 'photo', {
          caption,
          destination: target,
          mediaEdit: media.edit,
          allowComments: permissions['Allow comments'],
          allowDuet: permissions['Allow Duet'],
          allowStitch: permissions['Allow Stitch'],
        });
      }

      setProgress(100);
      setUploadStatus('Done!');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setTimeout(() => {
        setUploading(false);
        toast(destinationMessages[target]);
        router.replace(target === 'story' ? '/(tabs)' : '/(tabs)/profile');
      }, 400);
    } catch (err: any) {
      setUploading(false);
      setProgress(0);
      setUploadStatus('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      console.warn('Publish error:', err?.message || err);
      toast(err?.message || 'Failed to upload post. Please try again.');
    }
  };

  const togglePermission = (key: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      <StatusBar barStyle={colors.ink === '#FFFFFF' ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: topPadding + 4, borderBottomColor: colors.line }]}>
        <Pressable
          onPress={() => {
            Keyboard.dismiss();
            router.back();
          }}
          hitSlop={12}
          style={styles.closeBtn}
        >
          <X size={22} color={colors.ink} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>New post</Text>
        <View style={styles.headerRight}>
          {isKeyboardVisible ? (
            <Pressable
              onPress={() => Keyboard.dismiss()}
              hitSlop={8}
              style={[styles.doneBtn, { backgroundColor: colors.surface2 }]}
            >
              <Text style={[styles.doneBtnText, { color: colors.brand }]}>Done</Text>
            </Pressable>
          ) : (
            <Pressable
              disabled={uploading || !media.src}
              onPress={() => {
                Keyboard.dismiss();
                setChooserOpen(true);
              }}
              style={[
                styles.headerPostBtn,
                { backgroundColor: colors.brand },
                (uploading || !media.src) && { opacity: 0.5 },
              ]}
            >
              <Text style={styles.headerPostBtnText}>Post</Text>
            </Pressable>
          )}
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 48 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {/* Caption & Thumbnail Row */}
            <View style={styles.topRow}>
              <TextInput
                multiline
                placeholder="Say something about this. Add #hashtags to help people find it."
                placeholderTextColor={colors.muted}
                value={caption}
                onChangeText={setCaption}
                style={[styles.captionInput, { color: colors.ink }]}
              />
              <Pressable
                onPress={() => router.back()}
                style={[styles.thumbPreviewBox, { backgroundColor: colors.surface2 }]}
              >
                <MediaCanvas
                  src={media.src}
                  edit={media.edit}
                  style={{ width: '100%', height: '100%' }}
                  textScale={0.25}
                  isThumbnail={true}
                  muted={true}
                />
                <View style={styles.editBadge}>
                  <Text style={styles.editBadgeText}>
                    {media.kind === 'photo' ? 'Edit photo' : 'Edit video'}
                  </Text>
                </View>
              </Pressable>
            </View>

            {/* Quick Tag Pills */}
            <View style={[styles.quickTagsBar, { borderColor: colors.line }]}>
              <Pressable
                onPress={() =>
                  setCaption((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}#`)
                }
                style={styles.quickTagBtn}
              >
                <Hash size={16} color={colors.brand} />
                <Text style={[styles.quickTagText, { color: colors.ink }]}>Hashtags</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  setCaption((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@`)
                }
                style={styles.quickTagBtn}
              >
                <AtSign size={16} color={colors.brand} />
                <Text style={[styles.quickTagText, { color: colors.ink }]}>Tag people</Text>
              </Pressable>
            </View>

            {/* Meta Row Settings */}
            <View style={styles.settingsSection}>
              <Pressable
                onPress={() => toast('Location set to Lisbon')}
                style={[styles.settingRow, { borderBottomColor: colors.line }]}
              >
                <View style={styles.settingRowLeft}>
                  <MapPin size={20} color={colors.muted} />
                  <Text style={[styles.settingRowLabel, { color: colors.ink }]}>Add location</Text>
                </View>
                <View style={styles.settingRowRight}>
                  <Text style={[styles.settingRowValue, { color: colors.muted }]}>Lisbon</Text>
                  <ChevronRight size={18} color={colors.muted} />
                </View>
              </Pressable>

              <Pressable
                onPress={() => toast('Audience set to Everyone')}
                style={[styles.settingRow, { borderBottomColor: colors.line }]}
              >
                <View style={styles.settingRowLeft}>
                  <Globe size={20} color={colors.muted} />
                  <Text style={[styles.settingRowLabel, { color: colors.ink }]}>Audience</Text>
                </View>
                <View style={styles.settingRowRight}>
                  <Text style={[styles.settingRowValue, { color: colors.muted }]}>Everyone</Text>
                  <ChevronRight size={18} color={colors.muted} />
                </View>
              </Pressable>

              <View style={[styles.settingRow, { borderBottomColor: colors.line }]}>
                <View style={styles.settingRowLeft}>
                  <Settings size={20} color={colors.muted} />
                  <Text style={[styles.settingRowLabel, { color: colors.ink }]}>Advanced settings</Text>
                </View>
                <View style={[styles.badgePill, { backgroundColor: colors.surface2 }]}>
                  <Text style={[styles.badgeText, { color: colors.brand }]}>Coming soon</Text>
                </View>
              </View>
            </View>

            {/* Permission Toggles */}
            <View style={styles.togglesSection}>
              {permissionKeys.map((key) => (
                <View
                  key={key}
                  style={[styles.toggleRow, { borderBottomColor: colors.line }]}
                >
                  <Text style={[styles.toggleLabel, { color: colors.ink }]}>{key}</Text>
                  <Switch
                    value={permissions[key]}
                    onValueChange={() => togglePermission(key)}
                    trackColor={{ false: colors.surface2, true: colors.brand }}
                    thumbColor="#ffffff"
                  />
                </View>
              ))}
            </View>

            {/* Upload Progress Bar if active */}
            {uploading && (
              <View style={styles.uploadProgressBox}>
                <View style={styles.progressHeader}>
                  <UploadCloud size={16} color={colors.brand} />
                  <Text style={[styles.progressHeaderText, { color: colors.ink }]}>
                    {progress >= 100
                      ? 'Done! Nice one.'
                      : `${uploadStatus || 'Uploading...'} (${progress}%)`}
                  </Text>
                </View>
                <View style={[styles.progressBarTrack, { backgroundColor: colors.surface2 }]}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { width: `${progress}%`, backgroundColor: colors.brand },
                    ]}
                  />
                </View>
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.actionButtonsRow}>
              <Pressable
                disabled={uploading}
                onPress={() => {
                  toast('Saved to drafts');
                  router.push('/studio' as any);
                }}
                style={[
                  styles.draftBtn,
                  { backgroundColor: colors.surface },
                  uploading && { opacity: 0.5 },
                ]}
              >
                <Text style={[styles.draftBtnText, { color: colors.ink }]}>Save Draft</Text>
              </Pressable>

              <Pressable
                disabled={uploading || !media.src}
                onPress={() => {
                  Keyboard.dismiss();
                  setChooserOpen(true);
                }}
                style={[
                  styles.postBtn,
                  { backgroundColor: colors.brand },
                  (uploading || !media.src) && { opacity: 0.5 },
                ]}
              >
                <Text style={styles.postBtnText}>Post</Text>
              </Pressable>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>

      {/* Destination Chooser BottomSheet */}
      <BottomSheet
        open={chooserOpen}
        onClose={() => setChooserOpen(false)}
        title="Where should this go?"
        subtitle="You can change this later from your profile"
      >
        <View style={styles.destinationsBox}>
          {destinations.map((item) => {
            const isSelected = destination === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setDestination(item.key)}
                style={[
                  styles.destinationCard,
                  {
                    borderColor: isSelected ? colors.brand : colors.line,
                    backgroundColor: isSelected ? colors.surface2 : colors.bg,
                    borderWidth: isSelected ? 2 : 1,
                  },
                ]}
              >
                <View style={[styles.destinationIconBox, { backgroundColor: colors.surface }]}>
                  <item.icon size={20} color={colors.ink} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.destinationTitle, { color: colors.ink }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.destinationDesc, { color: colors.muted }]}>
                    {item.body}
                  </Text>
                </View>
                <View
                  style={[
                    styles.radioCircle,
                    {
                      borderColor: isSelected ? colors.brand : colors.line,
                      borderWidth: isSelected ? 6 : 1.5,
                    },
                  ]}
                />
              </Pressable>
            );
          })}

          <Pressable
            onPress={() => startPublish(destination)}
            style={[styles.confirmPublishBtn, { backgroundColor: colors.brand }]}
          >
            <Text style={styles.confirmPublishBtnText}>
              {destination === 'story'
                ? 'Share to story'
                : destination === 'both'
                ? 'Post to both'
                : 'Post to feed'}
            </Text>
          </Pressable>
        </View>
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  headerRight: {
    minWidth: 56,
    alignItems: 'flex-end',
  },
  doneBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  doneBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  headerPostBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
  },
  headerPostBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  topRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  captionInput: {
    flex: 1,
    minHeight: 110,
    fontSize: 14,
    textAlignVertical: 'top',
    lineHeight: 20,
  },
  thumbPreviewBox: {
    width: 96,
    height: 128,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingVertical: 4,
    alignItems: 'center',
  },
  editBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
  },
  quickTagsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginTop: 12,
  },
  quickTagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickTagText: {
    fontSize: 13,
    fontWeight: '600',
  },
  settingsSection: {
    paddingHorizontal: 16,
    marginTop: 8,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  settingRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingRowLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  settingRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  settingRowValue: {
    fontSize: 13,
  },
  badgePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  togglesSection: {
    paddingHorizontal: 16,
    marginTop: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  uploadProgressBox: {
    paddingHorizontal: 16,
    marginTop: 16,
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  progressHeaderText: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    marginTop: 24,
  },
  draftBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  postBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  destinationsBox: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 12,
  },
  destinationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 16,
  },
  destinationIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destinationTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  destinationDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  confirmPublishBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  confirmPublishBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
