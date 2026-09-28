import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ImagePlus, X } from 'lucide-react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { MediaCanvas } from '../../components/media/MediaCanvas';
import { MediaToolPanel } from '../../components/media/MediaToolPanel';
import { useMediaEdit } from '../../hooks/useMediaEdit';
import { useApp } from '../../contexts/AppContext';
import { useTheme } from '../../contexts/ThemeContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const templates = ['Top text', 'Top and bottom', 'Caption bar', 'Two panel'];
const sampleMemeTemplates = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1517849845537-4d257902454a?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=800&auto=format&fit=crop&q=80',
];

export default function MemeScreen() {
  const { colors } = useTheme();
  const { toast } = useApp();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const api = useMediaEdit();
  const [template, setTemplate] = useState('Top and bottom');
  const [top, setTop] = useState('When the video finally uploads');
  const [bottom, setBottom] = useState('on the first try');
  const [base, setBase] = useState(sampleMemeTemplates[0]);
  const [panel, setPanel] = useState<'Text' | 'Filters'>('Text');

  const pickImage = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
    });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setBase(result.assets[0].uri);
      toast('Custom base image loaded');
    }
  };

  const next = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push({
      pathname: '/post',
      params: {
        src: base,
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
        <Text style={[styles.headerTitle, { color: colors.ink }]}>Meme</Text>
        <Pressable onPress={next} style={styles.nextBtn}>
          <Text style={styles.nextBtnText}>Next</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Meme Canvas Preview */}
        <View style={styles.memeCanvasBox}>
          {template === 'Two panel' ? (
            <View style={styles.twoPanelRow}>
              <View style={{ flex: 1, height: '100%' }}>
                <MediaCanvas
                  src={base}
                  edit={{ ...api.edit, texts: [] }}
                  style={{ width: '100%', height: '100%' }}
                />
              </View>
              <View style={styles.twoPanelDivider} />
              <View style={{ flex: 1, height: '100%' }}>
                <MediaCanvas
                  src={base}
                  edit={{ ...api.edit, texts: [] }}
                  style={{ width: '100%', height: '100%' }}
                />
              </View>
            </View>
          ) : (
            <MediaCanvas
              src={base}
              edit={{ ...api.edit, texts: [] }}
              style={{ width: '100%', height: '100%' }}
            />
          )}

          {/* Top text / Caption */}
          {template === 'Caption bar' ? (
            <View style={styles.captionBar}>
              <Text style={styles.captionBarText}>{top}</Text>
            </View>
          ) : (
            <Text style={[styles.memeText, styles.topMemeText]}>{top}</Text>
          )}

          {/* Bottom text */}
          {(template === 'Top and bottom' || template === 'Two panel') && (
            <Text style={[styles.memeText, styles.bottomMemeText]}>{bottom}</Text>
          )}
        </View>

        {/* Templates Selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.templatesScroll}
        >
          {templates.map((item) => {
            const isSelected = item === template;
            return (
              <Pressable
                key={item}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  setTemplate(item);
                }}
                style={[
                  styles.templatePill,
                  isSelected
                    ? { backgroundColor: colors.brand }
                    : { backgroundColor: colors.surface },
                ]}
              >
                <Text
                  style={[
                    styles.templatePillText,
                    { color: isSelected ? '#ffffff' : colors.muted },
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Panel Tabs: Text vs Filters */}
        <View style={[styles.tabsRow, { borderBottomColor: colors.line }]}>
          {(['Text', 'Filters'] as const).map((tab) => {
            const isTabActive = panel === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => setPanel(tab)}
                style={styles.tabBtn}
              >
                <Text
                  style={[
                    styles.tabBtnText,
                    { color: isTabActive ? colors.ink : colors.muted, fontWeight: isTabActive ? '700' : '500' },
                  ]}
                >
                  {tab}
                </Text>
                {isTabActive && (
                  <View style={[styles.activeTabIndicator, { backgroundColor: colors.brand }]} />
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Tab Content */}
        {panel === 'Text' ? (
          <View style={styles.textSection}>
            <View style={styles.fieldBlock}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>
                {template === 'Caption bar' ? 'CAPTION' : 'TOP TEXT'}
              </Text>
              <TextInput
                value={top}
                onChangeText={setTop}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.line,
                    color: colors.ink,
                  },
                ]}
              />
            </View>

            {(template === 'Top and bottom' || template === 'Two panel') && (
              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: colors.muted }]}>
                  BOTTOM TEXT
                </Text>
                <TextInput
                  value={bottom}
                  onChangeText={setBottom}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.line,
                      color: colors.ink,
                    },
                  ]}
                />
              </View>
            )}

            {/* Template Images Grid */}
            <Text style={[styles.fieldLabel, { color: colors.muted, marginTop: 4 }]}>
              CHOOSE BASE TEMPLATE
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
            >
              {sampleMemeTemplates.map((src, idx) => {
                const isSelected = base === src;
                return (
                  <Pressable
                    key={idx}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      setBase(src);
                    }}
                    style={[
                      styles.baseThumb,
                      { borderColor: isSelected ? colors.brand : 'transparent' },
                    ]}
                  >
                    <Image
                      source={{ uri: src }}
                      style={{ width: '100%', height: '100%' }}
                      contentFit="cover"
                    />
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Upload Custom Image Button */}
            <Pressable
              onPress={pickImage}
              style={[
                styles.uploadBtn,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <ImagePlus size={18} color={colors.ink} />
              <Text style={[styles.uploadBtnText, { color: colors.ink }]}>
                Upload your own image
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.filtersSection}>
            <MediaToolPanel src={base} api={api} panel="Filters" tone="light" />
          </View>
        )}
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
  memeCanvasBox: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH,
    backgroundColor: '#000000',
    position: 'relative',
    overflow: 'hidden',
  },
  twoPanelRow: {
    flexDirection: 'row',
    width: '100%',
    height: '100%',
  },
  twoPanelDivider: {
    width: 2,
    backgroundColor: '#000000',
  },
  captionBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  captionBarText: {
    color: '#111111',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  memeText: {
    position: 'absolute',
    left: 16,
    right: 16,
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0,0,0,0.95)',
    textShadowOffset: { width: 1.5, height: 1.5 },
    textShadowRadius: 3,
  },
  topMemeText: {
    top: 16,
  },
  bottomMemeText: {
    bottom: 16,
  },
  templatesScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  templatePill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  templatePillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 20,
  },
  tabBtn: {
    paddingVertical: 10,
    position: 'relative',
  },
  tabBtnText: {
    fontSize: 14,
  },
  activeTabIndicator: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    height: 2,
    borderRadius: 1,
  },
  textSection: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 12,
  },
  fieldBlock: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  baseThumb: {
    width: 62,
    height: 62,
    borderRadius: 10,
    borderWidth: 2,
    overflow: 'hidden',
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 8,
  },
  uploadBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  filtersSection: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
});
