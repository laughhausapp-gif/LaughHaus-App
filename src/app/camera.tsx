import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  Camera,
  Music,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
  Timer,
  Trash2,
  X,
  Zap,
  Image as ImageIcon,
  Gauge,
} from 'lucide-react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { MediaCanvas } from '../components/media/MediaCanvas';
import { defaultEdit, mediaEffects, mediaFilters } from '../data/mediaFilters';
import { EffectId, MediaEdit } from '../types/media';
import { posters } from '../data/videos';

const durations = ['15s', '30s', '60s', '3m', '5m', '10m'];

const sideTools = [
  { icon: SwitchCamera, label: 'Flip' },
  { icon: Zap, label: 'Flash' },
  { icon: Timer, label: 'Timer' },
  { icon: Gauge, label: 'Speed' },
  { icon: Sparkles, label: 'Effects' },
  { icon: SlidersHorizontal, label: 'Filters' },
];

export default function CameraScreen() {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [liveFilter, setLiveFilter] = useState('Original');
  const [liveEffect, setLiveEffect] = useState<EffectId>('none');
  const [duration, setDuration] = useState('60s');
  const [recording, setRecording] = useState(false);
  const [clips, setClips] = useState<number[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [permissionGranted, setPermissionGranted] = useState(true);
  const [toolsOn, setToolsOn] = useState<Record<string, boolean>>({});

  const liveEdit: MediaEdit = {
    ...defaultEdit,
    filter: liveFilter,
    effect: liveEffect,
  };

  const toEditor = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push({
      pathname: '/editor',
      params: {
        filter: liveFilter,
        effect: liveEffect,
      },
    });
  };

  const toggleRecord = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (recording) {
      setClips((prev) => [...prev, elapsed || 15]);
      setRecording(false);
    } else {
      setRecording(true);
      setElapsed((prev) => prev + 15);
    }
  };

  const handleClose = () => {
    if (clips.length > 0) {
      Alert.alert(
        'Discard this recording?',
        "Your clips won't be saved.",
        [
          { text: 'Keep', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: () => router.back() },
        ]
      );
    } else {
      router.back();
    }
  };

  const total = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(
    elapsed % 60
  ).padStart(2, '0')}`;

  if (!permissionGranted) {
    return (
      <View style={[styles.permissionContainer, { paddingTop: topPadding }]}>
        <View style={styles.permissionCard}>
          <View style={styles.permissionIconCircle}>
            <Camera size={28} color="#111111" />
          </View>
          <Text style={styles.permissionTitle}>Let LaughHaus use your camera</Text>
          <Text style={styles.permissionBody}>
            We need your camera and microphone so you can record and add sound to your videos.
            Nothing is uploaded until you publish.
          </Text>
          <Pressable
            onPress={() => setPermissionGranted(true)}
            style={styles.permissionPrimaryBtn}
          >
            <Text style={styles.permissionPrimaryBtnText}>Allow camera and mic</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={styles.permissionSecondaryBtn}>
            <Text style={styles.permissionSecondaryBtnText}>Not now</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent />

      {/* Viewfinder Preview */}
      <MediaCanvas
        src={posters.dance}
        edit={liveEdit}
        style={StyleSheet.absoluteFill}
        fit="cover"
      />

      {/* Active Filter/Effect Badge */}
      {(liveFilter !== 'Original' || liveEffect !== 'none') && (
        <View style={[styles.filterBadge, { top: topPadding + 60 }]}>
          <Text style={styles.filterBadgeText}>
            {[
              liveFilter !== 'Original' ? liveFilter : null,
              liveEffect !== 'none'
                ? mediaEffects.find((e) => e.id === liveEffect)?.name
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      )}

      {/* Top Controls */}
      <View style={[styles.topBar, { paddingTop: topPadding + 10 }]}>
        <Pressable
          onPress={handleClose}
          style={styles.circleBtn}
          hitSlop={12}
        >
          <X size={20} color="#ffffff" />
        </Pressable>

        <Pressable
          onPress={() => router.push('/sound/s1')}
          style={styles.soundPill}
        >
          <Music size={14} color="#ffffff" />
          <Text style={styles.soundPillText}>Add sound</Text>
        </Pressable>

        <View style={{ width: 40 }} />
      </View>

      {/* Recording Duration Indicator */}
      {(recording || clips.length > 0) && (
        <View style={[styles.timerBadge, { top: topPadding + 14 }]}>
          <Text style={styles.timerBadgeText}>{total} / 10:00</Text>
        </View>
      )}

      {/* Right Side Tools */}
      <View style={[styles.sideTools, { top: topPadding + 70 }]}>
        {sideTools.map((tool) => {
          const isActive = toolsOn[tool.label];
          return (
            <Pressable
              key={tool.label}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setToolsOn((prev) => {
                  const next = { ...prev, [tool.label]: !prev[tool.label] };
                  if (tool.label === 'Filters' && next.Filters) next.Effects = false;
                  if (tool.label === 'Effects' && next.Effects) next.Filters = false;
                  return next;
                });
              }}
              style={styles.sideToolItem}
            >
              <View
                style={[
                  styles.sideToolCircle,
                  isActive && { backgroundColor: '#F5C542' },
                ]}
              >
                <tool.icon
                  size={20}
                  color={isActive ? '#111111' : '#ffffff'}
                />
              </View>
              <Text style={styles.sideToolLabel}>{tool.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Bottom Area */}
      <View style={[styles.bottomArea, { paddingBottom: insets.bottom + 16 }]}>
        {/* Clips Recorded List */}
        {clips.length > 0 && (
          <View style={styles.clipsRow}>
            {clips.map((clip, index) => (
              <View key={index} style={styles.clipBadge}>
                <Text style={styles.clipBadgeText}>
                  Clip {index + 1} · {clip}s
                </Text>
              </View>
            ))}
            <Pressable
              onPress={() => setClips((prev) => prev.slice(0, -1))}
              style={styles.clipDeleteBtn}
            >
              <Trash2 size={14} color="#ffffff" />
            </Pressable>
          </View>
        )}

        {/* Drawer for Filters or Effects */}
        {(toolsOn.Filters || toolsOn.Effects) && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.drawerList}
          >
            {(toolsOn.Filters
              ? mediaFilters.map((f) => ({
                  key: f.name,
                  label: f.name,
                  edit: { ...defaultEdit, filter: f.name, effect: liveEffect },
                }))
              : mediaEffects.map((e) => ({
                  key: e.id,
                  label: e.name,
                  edit: { ...defaultEdit, filter: liveFilter, effect: e.id },
                }))
            ).map((item) => {
              const active = toolsOn.Filters
                ? liveFilter === item.key
                : liveEffect === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    if (toolsOn.Filters) {
                      setLiveFilter(item.key);
                    } else {
                      setLiveEffect(item.key as EffectId);
                    }
                  }}
                  style={styles.drawerItem}
                >
                  <View
                    style={[
                      styles.drawerThumb,
                      active && { borderColor: '#F5C542', borderWidth: 2.5 },
                    ]}
                  >
                    <MediaCanvas
                      src={posters.dance}
                      edit={item.edit}
                      style={{ width: '100%', height: '100%' }}
                      textScale={0.3}
                    />
                  </View>
                  <Text
                    style={[
                      styles.drawerLabel,
                      active && { color: '#F5C542', fontWeight: '700' },
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Duration Selector */}
        <View style={styles.durationsRow}>
          {durations.map((item) => {
            const isSelected = item === duration;
            return (
              <Pressable
                key={item}
                onPress={() => setDuration(item)}
                style={styles.durationBtn}
              >
                <Text
                  style={[
                    styles.durationText,
                    isSelected && styles.durationTextSelected,
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Shutter / Bottom Controls Row */}
        <View style={styles.controlsRow}>
          {/* Gallery Button */}
          <Pressable onPress={toEditor} style={styles.auxControl}>
            <View style={styles.galleryThumb}>
              <Image
                source={{ uri: posters.travel }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            </View>
            <Text style={styles.auxLabel}>Gallery</Text>
          </Pressable>

          {/* Big Record Button */}
          <Pressable
            onPress={toggleRecord}
            style={styles.recordOuterCircle}
          >
            <View
              style={[
                styles.recordInner,
                recording ? styles.recordSquare : styles.recordCircle,
              ]}
            />
          </Pressable>

          {/* Next Button */}
          <Pressable
            onPress={toEditor}
            style={styles.auxControl}
          >
            <View style={styles.nextCircle}>
              <ImageIcon size={20} color="#ffffff" />
            </View>
            <Text style={styles.auxLabel}>Next</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    zIndex: 10,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  soundPillText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  filterBadge: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    zIndex: 9,
  },
  filterBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
  timerBadge: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: '#E51B2B',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    zIndex: 11,
  },
  timerBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  sideTools: {
    position: 'absolute',
    right: 16,
    gap: 16,
    zIndex: 10,
  },
  sideToolItem: {
    alignItems: 'center',
    gap: 4,
  },
  sideToolCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideToolLabel: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '500',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  bottomArea: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  clipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  clipBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  clipBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
  clipDeleteBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    padding: 6,
    borderRadius: 8,
  },
  drawerList: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 16,
  },
  drawerItem: {
    alignItems: 'center',
    width: 58,
    gap: 4,
  },
  drawerThumb: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    overflow: 'hidden',
  },
  drawerLabel: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  durationsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginBottom: 18,
  },
  durationBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  durationText: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 13,
    fontWeight: '700',
  },
  durationTextSelected: {
    color: '#F5C542',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 24,
  },
  auxControl: {
    alignItems: 'center',
    gap: 4,
    width: 56,
  },
  galleryThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    overflow: 'hidden',
  },
  nextCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E51B2B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  auxLabel: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '500',
  },
  recordOuterCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordInner: {
    backgroundColor: '#E51B2B',
  },
  recordCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
  },
  recordSquare: {
    width: 28,
    height: 28,
    borderRadius: 6,
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'flex-end',
    padding: 24,
  },
  permissionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  permissionIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111111',
    textAlign: 'center',
  },
  permissionBody: {
    fontSize: 13,
    color: '#777777',
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 8,
    marginBottom: 20,
  },
  permissionPrimaryBtn: {
    backgroundColor: '#E51B2B',
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  permissionPrimaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  permissionSecondaryBtn: {
    width: '100%',
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  permissionSecondaryBtnText: {
    color: '#777777',
    fontSize: 14,
    fontWeight: '600',
  },
});
