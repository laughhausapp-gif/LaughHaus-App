import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  StatusBar,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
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
import * as Haptics from 'expo-haptics';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { ensureReadableLocalFile, normalizeLocalMediaUri } from '../services/api/client';
import { MediaCanvas } from '../components/media/MediaCanvas';
import { defaultEdit, mediaEffects, mediaFilters } from '../data/mediaFilters';
import { EffectId } from '../types/media';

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
  const soundParams = useLocalSearchParams<{
    soundId?: string;
    soundTitle?: string;
    soundAuthor?: string;
  }>();
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();

  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [torch, setTorch] = useState(false);
  const cameraRef = useRef<CameraView>(null);
  const [recordedUri, setRecordedUri] = useState<string | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const [liveFilter, setLiveFilter] = useState('Original');
  const [liveEffect, setLiveEffect] = useState<EffectId>('none');
  const [duration, setDuration] = useState('60s');
  const [recording, setRecording] = useState(false);
  const [clips, setClips] = useState<number[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [toolsOn, setToolsOn] = useState<Record<string, boolean>>({});

  const timerRef = useRef<any>(null);
  const recordingPromiseRef = useRef<Promise<any> | null>(null);

  useEffect(() => {
    // Only request microphone access automatically once camera is already granted
    if (cameraPermission?.granted && !micPermission?.granted && micPermission?.canAskAgain) {
      requestMicPermission().catch(() => {});
    }
  }, [cameraPermission?.granted, micPermission, requestMicPermission]);

  useEffect(() => {
    // Fresh state on camera screen mount
    setRecordedUri(null);
    setClips([]);
    setElapsed(0);
    setRecording(false);
    setIsProcessing(false);
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const getDurationSeconds = (d: string) => {
    switch (d) {
      case '15s': return 15;
      case '30s': return 30;
      case '60s': return 60;
      case '3m': return 180;
      case '5m': return 300;
      case '10m': return 600;
      default: return 60;
    }
  };

  const isMirror = liveEffect === 'mirror';

  let filterOverlayColor: string | null = null;
  switch (liveFilter) {
    case 'Warm':
      filterOverlayColor = 'rgba(255, 160, 40, 0.16)';
      break;
    case 'Golden':
      filterOverlayColor = 'rgba(245, 197, 66, 0.22)';
      break;
    case 'Cool':
      filterOverlayColor = 'rgba(47, 128, 237, 0.16)';
      break;
    case 'Vivid':
      filterOverlayColor = 'rgba(255, 40, 40, 0.10)';
      break;
    case 'Mono':
    case 'Noir':
      filterOverlayColor = 'rgba(30, 30, 30, 0.40)';
      break;
    case 'Fade':
      filterOverlayColor = 'rgba(255, 255, 255, 0.14)';
      break;
    case 'Film':
      filterOverlayColor = 'rgba(200, 160, 110, 0.20)';
      break;
    default:
      filterOverlayColor = null;
  }

  const stopActiveRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
    try {
      cameraRef.current?.stopRecording();
    } catch {}
  };

  const copyToDocumentDirectory = async (sourceUri: string): Promise<string> => {
    try {
      if (!sourceUri) return sourceUri;
      return await ensureReadableLocalFile(sourceUri, 'mp4');
    } catch (err) {
      console.warn('Could not copy clip to documentDirectory:', err);
      return normalizeLocalMediaUri(sourceUri);
    }
  };

  const toEditor = async () => {
    if (isProcessing) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setIsProcessing(true);

    let targetUri = recordedUri;

    try {
      if (recording) {
        stopActiveRecording();
        if (recordingPromiseRef.current) {
          try {
            const res = await recordingPromiseRef.current;
            if (res?.uri) {
              targetUri = await copyToDocumentDirectory(res.uri);
              setRecordedUri(targetUri);
            }
          } catch (e) {
            console.warn('Error waiting for recording:', e);
          }
        }
      } else if (targetUri) {
        targetUri = await copyToDocumentDirectory(targetUri);
        setRecordedUri(targetUri);
      }
    } finally {
      setIsProcessing(false);
    }

    if (!targetUri && clips.length === 0) {
      Alert.alert('No video recorded', 'Please record a clip or choose one from your gallery first.');
      return;
    }

    const recordedDuration = elapsed > 0 ? elapsed : clips.reduce((a, b) => a + b, 0) || 15;

    router.push({
      pathname: '/editor',
      params: {
        src: targetUri || undefined,
        kind: 'video',
        filter: liveFilter,
        effect: liveEffect,
        duration: String(recordedDuration),
        soundId: soundParams.soundId,
        soundTitle: soundParams.soundTitle,
        soundAuthor: soundParams.soundAuthor,
      },
    });
  };

  const handleGallery = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission needed', 'Please allow gallery access to select media.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos', 'images'],
        allowsEditing: false,
        quality: 0.85,
        videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const isImage = asset.type === 'image';
        const safeUri = await ensureReadableLocalFile(asset.uri, isImage ? 'jpg' : 'mp4');
        const assetDuration = asset.duration ? Math.round(asset.duration) : 15;
        router.push({
          pathname: '/editor',
          params: {
            src: safeUri,
            kind: isImage ? 'photo' : 'video',
            filter: liveFilter,
            effect: liveEffect,
            duration: String(assetDuration),
            soundId: soundParams.soundId,
            soundTitle: soundParams.soundTitle,
            soundAuthor: soundParams.soundAuthor,
          },
        });
      }
    } catch (e) {
      console.warn('Gallery pick error:', e);
    }
  };

  const toggleRecord = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (recording) {
      stopActiveRecording();
    } else {
      if (!isCameraReady) {
        Alert.alert('Camera preparing', 'Please wait a moment for the camera to be ready.');
        return;
      }
      if (!micPermission?.granted) {
        const micRes = await requestMicPermission();
        if (!micRes.granted) {
          Alert.alert('Microphone needed', 'Please allow microphone access to record videos with sound.');
          return;
        }
      }

      const maxSec = getDurationSeconds(duration);
      setElapsed(0);
      setRecording(true);

      timerRef.current = setInterval(() => {
        setElapsed((prev) => {
          const next = prev + 1;
          if (next >= maxSec) {
            stopActiveRecording();
            return maxSec;
          }
          return next;
        });
      }, 1000);

      try {
        if (cameraRef.current) {
          const promise = cameraRef.current.recordAsync({
            maxDuration: maxSec,
          });
          recordingPromiseRef.current = promise;
          promise
            .then(async (vid) => {
              if (vid?.uri) {
                const safe = await copyToDocumentDirectory(vid.uri);
                setRecordedUri(safe);
                setClips((prev) => [...prev, elapsed || 1]);
              }
            })
            .catch((err) => {
              console.warn('recordAsync error:', err);
            })
            .finally(() => {
              if (timerRef.current) {
                clearInterval(timerRef.current);
                timerRef.current = null;
              }
              setRecording(false);
            });
        }
      } catch (err) {
        console.warn('Record start error:', err);
        stopActiveRecording();
      }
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

  const handleToolPress = (label: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (label === 'Flip') {
      setFacing((f) => (f === 'back' ? 'front' : 'back'));
      return;
    }
    if (label === 'Flash') {
      setTorch((t) => !t);
      return;
    }
    setToolsOn((prev) => {
      const next = { ...prev, [label]: !prev[label] };
      if (label === 'Filters' && next.Filters) next.Effects = false;
      if (label === 'Effects' && next.Effects) next.Filters = false;
      return next;
    });
  };

  const total = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(
    elapsed % 60
  ).padStart(2, '0')}`;

  const requestAllPermissions = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await requestCameraPermission();
    await requestMicPermission();
  };

  if (cameraPermission && !cameraPermission.granted) {
    const canAskAgain = cameraPermission.canAskAgain !== false;
    return (
      <View style={[styles.permissionContainer, { paddingTop: topPadding }]}>
        <View style={styles.permissionCard}>
          <View style={styles.permissionIconCircle}>
            <Camera size={28} color="#111111" />
          </View>
          <Text style={styles.permissionTitle}>
            {canAskAgain ? 'Camera & Microphone Access' : 'Camera Access Disabled'}
          </Text>
          <Text style={styles.permissionBody}>
            {canAskAgain
              ? 'LaughHaus uses your camera and microphone so you can record comedy videos, take photos, and capture audio for your posts and stories. Nothing is uploaded until you publish.'
              : 'Camera access is currently turned off in your device settings. You can enable camera and microphone access in Settings to record videos.'}
          </Text>
          {canAskAgain ? (
            <Pressable
              onPress={requestAllPermissions}
              style={styles.permissionPrimaryBtn}
            >
              <Text style={styles.permissionPrimaryBtnText}>Continue</Text>
            </Pressable>
          ) : (
            <>
              <Pressable
                onPress={() => Linking.openSettings().catch(() => {})}
                style={styles.permissionPrimaryBtn}
              >
                <Text style={styles.permissionPrimaryBtnText}>Open Settings</Text>
              </Pressable>
              <Pressable onPress={() => router.back()} style={styles.permissionSecondaryBtn}>
                <Text style={styles.permissionSecondaryBtnText}>Go Back</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent />

      {/* Viewfinder Preview */}
      <View style={[StyleSheet.absoluteFill, isMirror && { transform: [{ scaleX: -1 }] }]}>
        {cameraPermission?.granted ? (
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing={facing}
            enableTorch={torch}
            mode="video"
            videoQuality="720p"
            onCameraReady={() => setIsCameraReady(true)}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#111111', justifyContent: 'center', alignItems: 'center' }]}>
            <Camera size={44} color="#555555" />
            <Text style={{ color: '#888888', marginTop: 12, fontSize: 14 }}>Camera access required</Text>
          </View>
        )}
      </View>

      {/* Filter Overlay */}
      {filterOverlayColor && (
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: filterOverlayColor }]}
          pointerEvents="none"
        />
      )}

      {/* Retro Effect Overlay */}
      {liveEffect === 'retro' && (
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(245, 180, 50, 0.16)' }]}
          pointerEvents="none"
        />
      )}

      {/* Glow Effect */}
      {liveEffect === 'glow' && (
        <View
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255, 255, 255, 0.2)' }]}
          pointerEvents="none"
        />
      )}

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
          <Text style={styles.soundPillText} numberOfLines={1}>
            {soundParams.soundTitle || 'Add sound'}
          </Text>
        </Pressable>

        <View style={{ width: 40 }} />
      </View>

      {/* Recording Duration Indicator */}
      {(recording || clips.length > 0 || elapsed > 0) && (
        <View style={[styles.timerBadge, { top: topPadding + 14 }]}>
          <Text style={styles.timerBadgeText}>
            {total} / {duration}
          </Text>
        </View>
      )}

      {/* Right Side Tools */}
      <View style={[styles.sideTools, { top: topPadding + 70 }]}>
        {sideTools.map((tool) => {
          const isActive =
            tool.label === 'Flash'
              ? torch
              : tool.label === 'Flip'
              ? facing === 'front'
              : toolsOn[tool.label];
          return (
            <Pressable
              key={tool.label}
              onPress={() => handleToolPress(tool.label)}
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
                      src={recordedUri || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
                      edit={item.edit}
                      style={{ width: '100%', height: '100%' }}
                      textScale={0.3}
                      isThumbnail
                      muted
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
          <Pressable onPress={handleGallery} style={styles.auxControl}>
            <View style={[styles.galleryThumb, { justifyContent: 'center', alignItems: 'center', backgroundColor: '#222222' }]}>
              <ImageIcon size={20} color="#ffffff" />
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
            disabled={isProcessing}
            style={styles.auxControl}
          >
            <View style={styles.nextCircle}>
              {isProcessing ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <ImageIcon size={20} color="#ffffff" />
              )}
            </View>
            <Text style={styles.auxLabel}>{isProcessing ? 'Saving...' : 'Next'}</Text>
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
