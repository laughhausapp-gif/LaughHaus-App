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
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AtSign,
  Check,
  ChevronRight,
  CircleDashed,
  Globe,
  Hash,
  ImagePlus,
  Layers,
  LayoutGrid,
  MapPin,
  Search,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { MediaCanvas } from '../components/media/MediaCanvas';
import { BottomSheet } from '../components/ui/BottomSheet';
import { Avatar } from '../components/ui/Avatar';
import { defaultEdit } from '../data/mediaFilters';
import { categories as discoverCategories } from '../data/discover';
import { useApp } from '../contexts/AppContext';
import { useTheme } from '../contexts/ThemeContext';
import { usePreferences } from '../contexts/PreferencesContext';
import { useUpload } from '../contexts/UploadContext';
import { EditedMedia, EffectId } from '../types/media';
import { api } from '../services/api/client';
import { saveDraft, getDraftById, deleteDraft } from '../data/drafts';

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

const permissionKeys = [
  'Allow comments',
  'Allow reposts',
  'Allow downloads',
] as const;

const popularLocations = [
  'Lisbon, Portugal',
  'Lagos, Nigeria',
  'London, United Kingdom',
  'New York, NY',
  'Los Angeles, CA',
  'Paris, France',
  'Berlin, Germany',
  'Toronto, Canada',
  'Tokyo, Japan',
  'Accra, Ghana',
  'Nairobi, Kenya',
  'Dubai, UAE',
  'Johannesburg, South Africa',
  'Sydney, Australia',
];

export default function PostCreateScreen() {
  const { colors } = useTheme();
  const { t } = usePreferences();
  const { toast } = useApp();
  const { startUpload, preUploadVideo } = useUpload();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const params = useLocalSearchParams<{
    draftId?: string;
    src?: string;
    thumbnail?: string;
    kind?: 'video' | 'photo';
    filter?: string;
    effect?: string;
    trim?: string;
    texts?: string;
    adjustments?: string;
    soundId?: string;
    soundTitle?: string;
    soundAuthor?: string;
    aspectRatio?: string;
  }>();

  const isDetectedPhoto =
    params.kind === 'photo' ||
    (params.src
      ? /\.(jpe?g|png|webp|heic|gif)(\?|$)/i.test(params.src) ||
        params.src.includes('images.unsplash.com') ||
        params.src.startsWith('data:image/')
      : false);

  let parsedTrim: [number, number] | undefined = undefined;
  if (params.trim) {
    try {
      parsedTrim = JSON.parse(params.trim);
    } catch {}
  }

  let parsedTexts: any[] = [];
  if (params.texts) {
    try {
      parsedTexts = JSON.parse(params.texts);
    } catch {}
  }

  let parsedAdjust = defaultEdit.adjust;
  if (params.adjustments) {
    try {
      parsedAdjust = { ...defaultEdit.adjust, ...JSON.parse(params.adjustments) };
    } catch {}
  }

  const media: EditedMedia = {
    src: params.src || '',
    kind: isDetectedPhoto ? 'photo' : (params.kind || 'video'),
    edit: {
      ...defaultEdit,
      filter: params.filter || 'Original',
      effect: (params.effect as EffectId) || 'none',
      trim: parsedTrim,
      texts: parsedTexts,
      adjust: parsedAdjust,
      ratio: params.aspectRatio,
      soundId: params.soundId,
      soundTitle: params.soundTitle,
      soundAuthor: params.soundAuthor,
    },
  };

  const [caption, setCaption] = useState('');
  const [customThumbnail, setCustomThumbnail] = useState<string | undefined>(
    params.thumbnail || undefined
  );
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

  // Tagging People State
  const [taggedPeople, setTaggedPeople] = useState<string[]>([]);
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Location State
  const [location, setLocation] = useState<string | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['Fun']);

  const toggleCategory = (cat: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : prev.length < 3 ? [...prev, cat] : prev
    );
  };
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locationSearchQuery, setLocationSearchQuery] = useState('');
  const [locationResults, setLocationResults] = useState<string[]>([]);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // Load saved draft fields if reopening an existing draft
  useEffect(() => {
    if (!params.draftId) return;
    let active = true;
    getDraftById(params.draftId).then((draft) => {
      if (!active || !draft) return;
      setCaption(draft.caption || '');
      setLocation(draft.location || null);
      if (Array.isArray(draft.categories) && draft.categories.length > 0) {
        setSelectedCategories(draft.categories);
      }
      if (Array.isArray(draft.taggedPeople)) {
        setTaggedPeople(draft.taggedPeople);
      }
      if (draft.permissions) {
        setPermissions((prev) => ({ ...prev, ...draft.permissions }));
      }
      if (draft.thumbnail) {
        setCustomThumbnail(draft.thumbnail);
      }
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [params.draftId]);

  // Live worldwide location search via OpenStreetMap Nominatim (free, no API key required)
  useEffect(() => {
    if (!locationModalOpen) return;
    const q = locationSearchQuery.trim();
    if (q.length < 2) {
      setLocationResults([]);
      setLoadingLocations(false);
      return;
    }

    let active = true;
    setLoadingLocations(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=8&addressdetails=1`,
          {
            headers: {
              Accept: 'application/json',
              'User-Agent': 'LaughHausApp/1.0 (https://www.laughhaus.me)',
            },
          }
        );
        if (!res.ok) throw new Error('Location search failed');
        const data = await res.json();
        if (!active || !Array.isArray(data)) return;

        const seen = new Set<string>();
        const formatted: string[] = [];
        for (const item of data) {
          const addr = item.address || {};
          const primary =
            item.name ||
            addr.city ||
            addr.town ||
            addr.village ||
            addr.suburb ||
            addr.county ||
            '';
          const region = addr.city && addr.city !== primary
            ? addr.city
            : addr.state || addr.region || '';
          const country = addr.country || '';
          const parts = [primary, region, country].filter(Boolean);
          const label =
            parts.length > 0
              ? Array.from(new Set(parts)).join(', ')
              : String(item.display_name || '').split(',').slice(0, 3).join(',').trim();

          if (label && !seen.has(label.toLowerCase())) {
            seen.add(label.toLowerCase());
            formatted.push(label);
          }
        }
        setLocationResults(formatted);
      } catch {
        if (active) setLocationResults([]);
      } finally {
        if (active) setLoadingLocations(false);
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [locationModalOpen, locationSearchQuery]);

  const handlePickThumbnail = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        toast('Please allow photo library access to pick a cover image');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [9, 16],
        quality: 0.85,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setCustomThumbnail(res.assets[0].uri);
        toast('Video cover selected');
      }
    } catch {
      toast('Could not open photo library');
    }
  };

  const handleOpenEditor = () => {
    Keyboard.dismiss();
    if (params.draftId) {
      router.push({
        pathname: '/editor',
        params: {
          draftId: params.draftId,
          src: media.src,
          thumbnail: customThumbnail || '',
          kind: media.kind,
          filter: media.edit.filter || 'Original',
          effect: media.edit.effect || 'none',
          texts:
            media.edit.texts && media.edit.texts.length > 0
              ? JSON.stringify(media.edit.texts)
              : undefined,
          adjustments: media.edit.adjust ? JSON.stringify(media.edit.adjust) : undefined,
          aspectRatio: media.edit.ratio,
          soundId: media.edit.soundId,
          soundTitle: media.edit.soundTitle,
          soundAuthor: media.edit.soundAuthor,
        },
      } as any);
      return;
    }
    router.back();
  };

  // Start compressing & uploading video in the background while the user writes their caption
  useEffect(() => {
    if (!params.draftId && media.kind === 'video' && media.src) {
      preUploadVideo(media.src);
    }
  }, [params.draftId, media.kind, media.src, preUploadVideo]);

  // Fetch users when tag modal is open
  useEffect(() => {
    if (!tagModalOpen) return;
    let isCurrent = true;
    setLoadingUsers(true);
    const timer = setTimeout(() => {
      api.searchUsers(userSearchQuery)
        .then((users) => {
          if (isCurrent && Array.isArray(users)) {
            setSearchResults(users);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (isCurrent) setLoadingUsers(false);
        });
    }, 250);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [tagModalOpen, userSearchQuery]);

  const toggleTagUser = (username: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setTaggedPeople((prev) =>
      prev.includes(username) ? prev.filter((u) => u !== username) : [...prev, username]
    );
  };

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

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    toast(media.kind === 'video' ? 'Uploading video in background...' : 'Uploading post in background...');

    // Launch background upload task
    startUpload({
      media,
      thumbnail: media.kind === 'video' ? customThumbnail : undefined,
      caption,
      destination: target,
      location,
      mentions: taggedPeople,
      categories: selectedCategories,
      permissions,
    });

    // If publishing an existing draft, remove it from drafts
    if (params.draftId) {
      deleteDraft(params.draftId).catch(() => {});
    }

    // Immediately return the user to the app feed and dismiss all creation stack screens
    try {
      if (router.canDismiss()) {
        router.dismissAll();
      }
    } catch {}
    router.replace('/(tabs)');
  };

  const handleSaveDraft = async () => {
    if (savingDraft) return;
    Keyboard.dismiss();
    if (!media.src) {
      toast('No media to save as draft');
      return;
    }
    setSavingDraft(true);
    try {
      await saveDraft({
        id: params.draftId,
        src: media.src,
        thumbnail: customThumbnail || params.thumbnail,
        kind: media.kind,
        caption,
        location,
        categories: selectedCategories,
        taggedPeople,
        permissions,
        edit: {
          filter: params.filter || 'Original',
          effect: params.effect || 'none',
          trim: parsedTrim,
          texts: parsedTexts,
          adjustments: parsedAdjust,
          aspectRatio: params.aspectRatio,
          soundId: params.soundId,
          soundTitle: params.soundTitle,
          soundAuthor: params.soundAuthor,
        },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast('Saved to drafts');
      try {
        if (router.canDismiss()) {
          router.dismissAll();
        }
      } catch {}
      router.replace('/(tabs)');
    } catch (err) {
      console.warn('Save draft failed:', err);
      toast('Could not save draft');
    } finally {
      setSavingDraft(false);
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
        <Text style={[styles.headerTitle, { color: colors.ink }]}>
          {params.draftId ? t('post.editDraft') : t('post.newPost')}
        </Text>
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
              disabled={!media.src}
              onPress={() => {
                Keyboard.dismiss();
                setChooserOpen(true);
              }}
              style={[
                styles.headerPostBtn,
                { backgroundColor: colors.brand },
                !media.src && { opacity: 0.5 },
              ]}
            >
              <Text style={styles.headerPostBtnText}>{t('post.post')}</Text>
            </Pressable>
          )}
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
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
                placeholder={t('post.captionPlaceholder')}
                placeholderTextColor={colors.muted}
                value={caption}
                onChangeText={setCaption}
                style={[styles.captionInput, { color: colors.ink }]}
              />
              <View style={styles.thumbColumn}>
                <Pressable
                  onPress={handleOpenEditor}
                  style={[styles.thumbPreviewBox, { backgroundColor: colors.surface2 }]}
                >
                  {media.kind === 'video' && customThumbnail ? (
                    <Image
                      source={{ uri: customThumbnail }}
                      style={{ width: '100%', height: '100%' }}
                      contentFit="cover"
                    />
                  ) : (
                    <MediaCanvas
                      src={media.src}
                      edit={media.edit}
                      style={{ width: '100%', height: '100%' }}
                      textScale={0.25}
                      isThumbnail={true}
                      thumbnail={customThumbnail}
                      muted={true}
                    />
                  )}
                  <View style={styles.editBadge}>
                    <Text style={styles.editBadgeText}>
                      {media.kind === 'photo' ? t('post.editPhoto') : t('post.editVideo')}
                    </Text>
                  </View>
                </Pressable>
                {media.kind === 'video' && (
                  <View style={styles.coverActionsRow}>
                    <Pressable
                      onPress={handlePickThumbnail}
                      style={[styles.coverBtn, { backgroundColor: colors.surface2 }]}
                    >
                      <ImagePlus size={12} color={colors.brand} />
                      <Text style={[styles.coverBtnText, { color: colors.ink }]} numberOfLines={1}>
                        {customThumbnail ? t('post.changeCover') : t('post.selectCover')}
                      </Text>
                    </Pressable>
                    {customThumbnail && (
                      <Pressable
                        onPress={() => setCustomThumbnail(undefined)}
                        hitSlop={6}
                        style={[styles.coverClearBtn, { backgroundColor: colors.surface2 }]}
                        accessibilityLabel="Remove custom cover"
                      >
                        <X size={12} color={colors.muted} />
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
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
                <Text style={[styles.quickTagText, { color: colors.ink }]}>{t('post.hashtags')}</Text>
              </Pressable>
              <Pressable
                onPress={() => setTagModalOpen(true)}
                style={styles.quickTagBtn}
              >
                <AtSign size={16} color={colors.brand} />
                <Text style={[styles.quickTagText, { color: colors.ink }]}>
                  {t('post.tagPeople')} {taggedPeople.length > 0 ? `(${taggedPeople.length})` : ''}
                </Text>
              </Pressable>
            </View>

            {/* Tagged People Chips */}
            {taggedPeople.length > 0 && (
              <View style={styles.taggedChipsContainer}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.taggedChipsRow}
                >
                  {taggedPeople.map((uname) => (
                    <View
                      key={uname}
                      style={[styles.taggedChip, { backgroundColor: colors.surface2 }]}
                    >
                      <Text style={[styles.taggedChipText, { color: colors.ink }]}>@{uname}</Text>
                      <Pressable
                        onPress={() => toggleTagUser(uname)}
                        hitSlop={8}
                        style={styles.taggedChipRemove}
                      >
                        <X size={13} color={colors.muted} />
                      </Pressable>
                    </View>
                  ))}
                  <Pressable
                    onPress={() => setTagModalOpen(true)}
                    style={[styles.addMoreTagBtn, { borderColor: colors.line }]}
                  >
                    <Text style={[styles.addMoreTagText, { color: colors.brand }]}>+ Add more</Text>
                  </Pressable>
                </ScrollView>
              </View>
            )}

            {/* #25: Category Selection Chips */}
            <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink, marginBottom: 8 }}>
                {t('post.categories')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingRight: 16 }}
              >
                {discoverCategories
                  .filter((c) => c !== 'Trending')
                  .map((cat) => {
                    const active = selectedCategories.includes(cat);
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => toggleCategory(cat)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 7,
                          borderRadius: 18,
                          backgroundColor: active ? colors.brand : colors.surface2,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: active ? '#ffffff' : colors.ink,
                          }}
                        >
                          {cat}
                        </Text>
                      </Pressable>
                    );
                  })}
              </ScrollView>
            </View>

            {/* Meta Row Settings */}
            <View style={styles.settingsSection}>
              <Pressable
                onPress={() => setLocationModalOpen(true)}
                style={[styles.settingRow, { borderBottomColor: colors.line }]}
              >
                <View style={styles.settingRowLeft}>
                  <MapPin size={20} color={location ? colors.brand : colors.muted} />
                  <Text style={[styles.settingRowLabel, { color: colors.ink }]}>
                    {location ? 'Location' : 'Add location'}
                  </Text>
                </View>
                <View style={styles.settingRowRight}>
                  {location ? (
                    <View style={styles.selectedLocationBox}>
                      <Text style={[styles.settingRowValueActive, { color: colors.ink }]} numberOfLines={1}>
                        {location}
                      </Text>
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          setLocation(null);
                        }}
                        hitSlop={10}
                      >
                        <X size={16} color={colors.muted} />
                      </Pressable>
                    </View>
                  ) : (
                    <>
                      <Text style={[styles.settingRowValue, { color: colors.muted }]}>None</Text>
                      <ChevronRight size={18} color={colors.muted} />
                    </>
                  )}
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

            {/* Action Buttons */}
            <View style={styles.actionButtonsRow}>
              <Pressable
                disabled={savingDraft || !media.src}
                onPress={handleSaveDraft}
                style={[
                  styles.draftBtn,
                  { backgroundColor: colors.surface },
                  (savingDraft || !media.src) && { opacity: 0.6 },
                ]}
              >
                <Text style={[styles.draftBtnText, { color: colors.ink }]}>
                  {savingDraft ? 'Saving...' : 'Save Draft'}
                </Text>
              </Pressable>

              <Pressable
                disabled={!media.src}
                onPress={() => {
                  Keyboard.dismiss();
                  setChooserOpen(true);
                }}
                style={[
                  styles.postBtn,
                  { backgroundColor: colors.brand },
                  !media.src && { opacity: 0.5 },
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

      {/* Tag People BottomSheet */}
      <BottomSheet
        open={tagModalOpen}
        onClose={() => setTagModalOpen(false)}
        title="Tag people"
        subtitle="Search creators or friends to mention"
      >
        <View style={{ paddingBottom: 16 }}>
          <View style={[styles.modalSearchBox, { backgroundColor: colors.surface2 }]}>
            <Search size={16} color={colors.muted} />
            <TextInput
              placeholder="Search users by name or username..."
              placeholderTextColor={colors.muted}
              value={userSearchQuery}
              onChangeText={setUserSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.modalSearchInput, { color: colors.ink }]}
            />
            {userSearchQuery.length > 0 && (
              <Pressable onPress={() => setUserSearchQuery('')} hitSlop={8}>
                <X size={16} color={colors.muted} />
              </Pressable>
            )}
          </View>

          <ScrollView style={styles.sheetList} keyboardShouldPersistTaps="handled">
            {loadingUsers ? (
              <ActivityIndicator style={{ paddingVertical: 24 }} color={colors.brand} />
            ) : searchResults.length === 0 ? (
              <Text style={[styles.emptySheetText, { color: colors.muted }]}>
                {userSearchQuery ? 'No users found matching your search' : 'No suggestions available'}
              </Text>
            ) : (
              searchResults.map((u) => {
                const isTagged = taggedPeople.includes(u.username);
                return (
                  <Pressable
                    key={u.id || u.username}
                    onPress={() => toggleTagUser(u.username)}
                    style={[styles.sheetUserRow, { borderBottomColor: colors.line }]}
                  >
                    <View style={styles.sheetUserInfo}>
                      <Avatar src={u.avatar} size={38} />
                      <View style={styles.sheetUserText}>
                        <Text style={[styles.sheetUserName, { color: colors.ink }]} numberOfLines={1}>
                          {u.displayName || u.username}
                        </Text>
                        <Text style={[styles.sheetUserHandle, { color: colors.muted }]} numberOfLines={1}>
                          @{u.username}
                        </Text>
                      </View>
                    </View>
                    <View
                      style={[
                        styles.sheetCheckCircle,
                        isTagged
                          ? { backgroundColor: colors.brand }
                          : { borderWidth: 1.5, borderColor: colors.line },
                      ]}
                    >
                      {isTagged && <Check size={14} color="#ffffff" />}
                    </View>
                  </Pressable>
                );
              })
            )}
          </ScrollView>

          <Pressable
            onPress={() => setTagModalOpen(false)}
            style={[styles.sheetDoneBtn, { backgroundColor: colors.brand }]}
          >
            <Text style={styles.sheetDoneBtnText}>
              Done {taggedPeople.length > 0 ? `(${taggedPeople.length} tagged)` : ''}
            </Text>
          </Pressable>
        </View>
      </BottomSheet>

      {/* Add Location BottomSheet */}
      <BottomSheet
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        title="Add location"
        subtitle="Select a location or type your own"
      >
        <View style={{ paddingBottom: 16 }}>
          <View style={[styles.modalSearchBox, { backgroundColor: colors.surface2 }]}>
            <Search size={16} color={colors.muted} />
            <TextInput
              placeholder="Search or enter city, venue, place..."
              placeholderTextColor={colors.muted}
              value={locationSearchQuery}
              onChangeText={setLocationSearchQuery}
              autoCapitalize="words"
              style={[styles.modalSearchInput, { color: colors.ink }]}
            />
            {locationSearchQuery.length > 0 && (
              <Pressable onPress={() => setLocationSearchQuery('')} hitSlop={8}>
                <X size={16} color={colors.muted} />
              </Pressable>
            )}
          </View>

          <ScrollView style={styles.sheetList} keyboardShouldPersistTaps="handled">
            {loadingLocations && (
              <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.brand} />
              </View>
            )}

            {locationSearchQuery.trim().length > 0 &&
              !locationResults.some(
                (loc) => loc.toLowerCase() === locationSearchQuery.trim().toLowerCase()
              ) &&
              !popularLocations.some(
                (loc) => loc.toLowerCase() === locationSearchQuery.trim().toLowerCase()
              ) && (
                <Pressable
                  onPress={() => {
                    setLocation(locationSearchQuery.trim());
                    setLocationSearchQuery('');
                    setLocationModalOpen(false);
                  }}
                  style={[styles.sheetLocationRow, { borderBottomColor: colors.line }]}
                >
                  <View style={styles.sheetLocationLeft}>
                    <MapPin size={18} color={colors.brand} />
                    <Text style={[styles.sheetLocationText, { color: colors.brand, fontWeight: '700' }]}>
                      Use "{locationSearchQuery.trim()}"
                    </Text>
                  </View>
                </Pressable>
              )}

            {(locationSearchQuery.trim().length >= 2 && locationResults.length > 0
              ? locationResults
              : popularLocations.filter((loc) =>
                  loc.toLowerCase().includes(locationSearchQuery.trim().toLowerCase())
                )
            ).map((loc) => {
              const isSelected = location === loc;
              return (
                <Pressable
                  key={loc}
                  onPress={() => {
                    setLocation(isSelected ? null : loc);
                    setLocationSearchQuery('');
                    setLocationModalOpen(false);
                  }}
                  style={[styles.sheetLocationRow, { borderBottomColor: colors.line }]}
                >
                  <View style={styles.sheetLocationLeft}>
                    <MapPin size={18} color={isSelected ? colors.brand : colors.muted} />
                    <Text
                      style={[
                        styles.sheetLocationText,
                        { color: isSelected ? colors.brand : colors.ink },
                      ]}
                      numberOfLines={2}
                    >
                      {loc}
                    </Text>
                  </View>
                  {isSelected && <Check size={16} color={colors.brand} />}
                </Pressable>
              );
            })}
          </ScrollView>

          {location && (
            <Pressable
              onPress={() => {
                setLocation(null);
                setLocationModalOpen(false);
              }}
              style={[
                styles.sheetDoneBtn,
                { backgroundColor: colors.surface2, marginTop: 8 },
              ]}
            >
              <Text style={[styles.sheetDoneBtnText, { color: colors.muted }]}>
                Clear location
              </Text>
            </Pressable>
          )}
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
  thumbColumn: {
    alignItems: 'center',
    gap: 6,
  },
  thumbPreviewBox: {
    width: 96,
    height: 128,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  coverActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    width: 96,
  },
  coverBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  coverBtnText: {
    fontSize: 10,
    fontWeight: '700',
  },
  coverClearBtn: {
    width: 22,
    height: 22,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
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
  taggedChipsContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  taggedChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  taggedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 16,
    gap: 6,
  },
  taggedChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  taggedChipRemove: {
    padding: 2,
  },
  addMoreTagBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 16,
  },
  addMoreTagText: {
    fontSize: 12,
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
  settingRowValueActive: {
    fontSize: 13,
    fontWeight: '600',
  },
  selectedLocationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 200,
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
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    borderRadius: 12,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  sheetList: {
    maxHeight: 280,
    paddingHorizontal: 16,
  },
  sheetUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetUserInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  sheetUserText: {
    flex: 1,
  },
  sheetUserName: {
    fontSize: 14,
    fontWeight: '600',
  },
  sheetUserHandle: {
    fontSize: 12,
    marginTop: 2,
  },
  sheetCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetLocationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sheetLocationText: {
    fontSize: 14,
    fontWeight: '500',
  },
  emptySheetText: {
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 13,
  },
  sheetDoneBtn: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetDoneBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
