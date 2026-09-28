import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Crop,
  ImagePlus,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Type,
  X,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { MediaCanvas } from '../../components/media/MediaCanvas';
import { MediaPanel, MediaToolPanel } from '../../components/media/MediaToolPanel';
import { useMediaEdit } from '../../hooks/useMediaEdit';
import { useApp } from '../../contexts/AppContext';
import { useTheme } from '../../contexts/ThemeContext';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

type PhotoTool = MediaPanel | 'Crop';

const tools: { icon: any; label: PhotoTool }[] = [
  { icon: SlidersHorizontal, label: 'Filters' },
  { icon: Sparkles, label: 'Effects' },
  { icon: Type, label: 'Text' },
  { icon: Sun, label: 'Adjust' },
  { icon: Crop, label: 'Crop' },
];

const ratios = [
  { label: '1:1', value: 1 },
  { label: '4:5', value: 4 / 5 },
  { label: '9:16', value: 9 / 16 },
  { label: '16:9', value: 16 / 9 },
];

export default function PhotoPostScreen() {
  const { colors } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const params = useLocalSearchParams<{ initialImages?: string; src?: string }>();
  const api = useMediaEdit();
  const [images, setImages] = useState<string[]>(() => {
    if (params.initialImages) {
      try {
        const parsed = JSON.parse(params.initialImages);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {}
    }
    if (params.src) return [params.src];
    return [];
  });
  const [selected, setSelected] = useState(0);
  const [tool, setTool] = useState<PhotoTool>('Filters');
  const [ratio, setRatio] = useState('1:1');
  const [rotation, setRotation] = useState(0);

  const aspect = ratios.find((r) => r.label === ratio)?.value ?? 1;
  const current = images.length > 0 ? images[Math.min(selected, images.length - 1)] : null;

  const pickImages = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      toast('Gallery permission is needed to pick photos');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.9,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      const uris = result.assets.map((a) => a.uri);
      setImages((prev) => [...prev, ...uris].slice(0, 10));
      toast(uris.length > 1 ? `${uris.length} photos added` : 'Photo added');
    }
  };

  const next = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (images.length === 0 || !images[0]) {
      toast('Please select at least one photo');
      return;
    }
    router.push({
      pathname: '/post',
      params: {
        src: images[0],
        kind: 'photo',
        filter: api.edit.filter,
        effect: api.edit.effect,
      },
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      <StatusBar barStyle={colors.ink === '#FFFFFF' ? 'light-content' : 'dark-content'} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: topPadding + 4, borderBottomColor: colors.line }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.closeBtn}
        >
          <X size={22} color={colors.ink} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Photo post</Text>
        <Pressable onPress={next} style={styles.nextBtn}>
          <Text style={styles.nextBtnText}>Next</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 20 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Preview Container */}
        <View style={[styles.previewArea, { backgroundColor: colors.surface2 }]}>
          {current ? (
            <View
              style={[
                styles.canvasWrapper,
                {
                  aspectRatio: aspect,
                  transform: [{ rotate: `${rotation}deg` }],
                },
              ]}
            >
              <MediaCanvas
                src={current}
                edit={api.edit}
                style={{ width: '100%', height: '100%' }}
                editable={tool === 'Text'}
                selectedText={api.selectedText}
                onSelectText={api.setSelectedText}
                onMoveText={(id, x, y) => api.updateText(id, { x, y })}
              />

              {images.length > 1 && (
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {selected + 1}/{images.length}
                  </Text>
                </View>
              )}
            </View>
          ) : (
            <Pressable
              onPress={pickImages}
              style={[
                styles.canvasWrapper,
                {
                  aspectRatio: 1,
                  justifyContent: 'center',
                  alignItems: 'center',
                  backgroundColor: colors.surface,
                  borderRadius: 16,
                },
              ]}
            >
              <ImagePlus size={36} color={colors.brand} />
              <Text style={{ color: colors.ink, fontWeight: 'bold', marginTop: 12, fontSize: 16 }}>
                Tap to select photos
              </Text>
              <Text style={{ color: colors.muted, marginTop: 4, fontSize: 13 }}>
                Choose one or more photos from your gallery
              </Text>
            </Pressable>
          )}
        </View>

        {/* Thumbnails Carousel */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.thumbsScroll}
        >
          {images.map((image, index) => {
            const isSelected = index === selected;
            return (
              <View key={`${image}-${index}`} style={styles.thumbWrapper}>
                <Pressable
                  onPress={() => setSelected(index)}
                  style={[
                    styles.thumbBox,
                    {
                      borderColor: isSelected ? colors.brand : 'transparent',
                    },
                  ]}
                >
                  <MediaCanvas
                    src={image}
                    edit={{ ...api.edit, texts: [] }}
                    style={{ width: '100%', height: '100%' }}
                    textScale={0.3}
                  />
                </Pressable>
                {images.length > 1 && (
                  <Pressable
                    onPress={() => {
                      setImages(images.filter((_, i) => i !== index));
                      setSelected(Math.max(0, Math.min(selected, images.length - 2)));
                    }}
                    style={[styles.removeThumbBtn, { backgroundColor: colors.ink }]}
                    hitSlop={8}
                  >
                    <X size={10} color={colors.bg} />
                  </Pressable>
                )}
              </View>
            );
          })}
          <Pressable
            onPress={pickImages}
            style={[styles.addThumbBtn, { borderColor: colors.line }]}
          >
            <ImagePlus size={18} color={colors.muted} />
            <Text style={[styles.addThumbText, { color: colors.muted }]}>Add</Text>
          </Pressable>
        </ScrollView>

        {/* Tool Config Section */}
        <View style={[styles.toolConfigCard, { backgroundColor: colors.surface }]}>
          {tool === 'Crop' ? (
            <View style={styles.cropRow}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {ratios.map((r) => (
                  <Pressable
                    key={r.label}
                    onPress={() => setRatio(r.label)}
                    style={[
                      styles.cropPill,
                      ratio === r.label
                        ? { backgroundColor: colors.brand }
                        : { backgroundColor: colors.surface2 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.cropPillText,
                        { color: ratio === r.label ? '#ffffff' : colors.ink },
                      ]}
                    >
                      {r.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable
                onPress={() => setRotation((v) => (v + 90) % 360)}
                style={[styles.rotateBtn, { backgroundColor: colors.surface2 }]}
              >
                <RotateCw size={14} color={colors.ink} />
                <Text style={[styles.rotateBtnText, { color: colors.ink }]}>Rotate</Text>
              </Pressable>
            </View>
          ) : (
            <MediaToolPanel src={current || ''} api={api} panel={tool} tone="light" />
          )}
        </View>

        {/* Tools Selector */}
        <View style={styles.toolsSelectorRow}>
          {tools.map((item) => {
            const isActive = tool === item.label;
            return (
              <Pressable
                key={item.label}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  setTool(item.label);
                }}
                style={styles.toolItem}
              >
                <View
                  style={[
                    styles.toolIconBox,
                    {
                      backgroundColor: isActive ? colors.brand : colors.surface,
                    },
                  ]}
                >
                  <item.icon
                    size={20}
                    color={isActive ? '#ffffff' : colors.ink}
                  />
                </View>
                <Text style={[styles.toolItemLabel, { color: colors.muted }]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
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
  nextBtn: {
    backgroundColor: '#E51B2B',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 16,
  },
  nextBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  previewArea: {
    width: '100%',
    maxHeight: SCREEN_HEIGHT * 0.45,
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  canvasWrapper: {
    width: '100%',
    maxHeight: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  countBadge: {
    position: 'absolute',
    top: 10,
    right: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  countBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  thumbsScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    alignItems: 'center',
  },
  thumbWrapper: {
    position: 'relative',
  },
  thumbBox: {
    width: 60,
    height: 60,
    borderRadius: 10,
    borderWidth: 2,
    overflow: 'hidden',
  },
  removeThumbBtn: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  addThumbBtn: {
    width: 60,
    height: 60,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  addThumbText: {
    fontSize: 10,
    fontWeight: '600',
  },
  toolConfigCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 12,
    minHeight: 90,
    justifyContent: 'center',
  },
  cropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cropPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  cropPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  rotateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  rotateBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  toolsSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
    marginTop: 16,
  },
  toolItem: {
    alignItems: 'center',
    gap: 5,
  },
  toolIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolItemLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
});
