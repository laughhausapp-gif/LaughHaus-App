import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  Dimensions,
  Platform,
  StatusBar,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import {
  Crop,
  Gauge,
  Mic,
  Music,
  Plus,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Split,
  Sun,
  Trash2,
  Type,
  Volume2,
  X,
  Upload,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { ensureReadableLocalFile, normalizeLocalMediaUri } from '../services/api/client';
import { MediaCanvas } from '../components/media/MediaCanvas';
import { MediaPanel, MediaToolPanel } from '../components/media/MediaToolPanel';
import { useMediaEdit } from '../hooks/useMediaEdit';
import { useApp } from '../contexts/AppContext';
import { sounds } from '../data/discover';
import { EffectId } from '../types/media';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

type Tool =
  | 'Filters'
  | 'Effects'
  | 'Text'
  | 'Adjust'
  | 'Trim'
  | 'Split'
  | 'Delete'
  | 'Crop'
  | 'Rotate'
  | 'Speed'
  | 'Voice-over'
  | 'Sound'
  | 'Volume';

const tools: { icon: any; label: Tool }[] = [
  { icon: SlidersHorizontal, label: 'Filters' },
  { icon: Sparkles, label: 'Effects' },
  { icon: Type, label: 'Text' },
  { icon: Sun, label: 'Adjust' },
  { icon: Scissors, label: 'Trim' },
  { icon: Split, label: 'Split' },
  { icon: Trash2, label: 'Delete' },
  { icon: Crop, label: 'Crop' },
  { icon: RotateCw, label: 'Rotate' },
  { icon: Gauge, label: 'Speed' },
  { icon: Mic, label: 'Voice-over' },
  { icon: Music, label: 'Sound' },
  { icon: Volume2, label: 'Volume' },
];

const mediaPanels: Tool[] = ['Filters', 'Effects', 'Text', 'Adjust'];

const ratios = [
  { label: 'Original', value: undefined },
  { label: '9:16', value: 9 / 16 },
  { label: '4:5', value: 4 / 5 },
  { label: '1:1', value: 1 },
  { label: '16:9', value: 16 / 9 },
];

const speeds = ['0.5x', '1x', '1.5x', '2x'];

interface Clip {
  id: string;
  src: string;
  seconds: number;
}

function fmt(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(
    Math.round(seconds % 60)
  ).padStart(2, '0')}`;
}

export default function EditorScreen() {
  const insets = useSafeAreaInsets();
  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );
  const { toast } = useApp();
  const params = useLocalSearchParams<{
    draftId?: string;
    src?: string;
    thumbnail?: string;
    filter?: string;
    effect?: string;
    kind?: 'video' | 'photo';
    duration?: string;
    texts?: string;
    adjustments?: string;
    aspectRatio?: string;
    soundId?: string;
    soundTitle?: string;
    soundAuthor?: string;
  }>();

  let initialTexts: any[] | undefined;
  if (params.texts) {
    try {
      const parsed = JSON.parse(params.texts);
      if (Array.isArray(parsed)) initialTexts = parsed;
    } catch {}
  }

  let initialAdjust: any | undefined;
  if (params.adjustments) {
    try {
      initialAdjust = JSON.parse(params.adjustments);
    } catch {}
  }

  const api = useMediaEdit({
    filter: params.filter || 'Original',
    effect: (params.effect as EffectId) || 'none',
    ...(initialTexts ? { texts: initialTexts } : {}),
    ...(initialAdjust ? { adjust: initialAdjust } : {}),
  });

  const [tool, setTool] = useState<Tool>('Filters');
  const initialSeconds = params.duration ? parseFloat(params.duration) || 15 : 15;
  const [clips, setClips] = useState<Clip[]>(() => {
    if (params.src) {
      return [{ id: 'c1', src: normalizeLocalMediaUri(params.src), seconds: initialSeconds }];
    }
    return [];
  });
  const [selected, setSelected] = useState(0);
  const [trim, setTrim] = useState<Record<string, [number, number]>>({});
  const [ratio, setRatio] = useState(params.aspectRatio || 'Original');
  const [rotation, setRotation] = useState(0);
  const [speed, setSpeed] = useState('1x');
  const [voice, setVoice] = useState<'idle' | 'recording' | 'done'>('idle');
  const [sound, setSound] = useState<string | null>(null);
  const [volume, setVolume] = useState({ original: 80, sound: 60 });
  const [isPaused, setIsPaused] = useState(false);
  const [clipThumbnails, setClipThumbnails] = useState<Record<string, any>>({});

  useEffect(() => {
    const currentSrc = params.src;
    if (currentSrc) {
      const normalized = normalizeLocalMediaUri(currentSrc);
      setClips((prev) => {
        if (prev.length === 1 && prev[0].src === normalized) return prev;
        return [{ id: `c_${Date.now()}`, src: normalized, seconds: initialSeconds }];
      });
    }
  }, [params.src, initialSeconds]);

  useFocusEffect(
    useCallback(() => {
      setIsPaused(false);
      return () => {
        setIsPaused(true);
      };
    }, [])
  );

  const clip = clips.length > 0 ? clips[Math.min(selected, clips.length - 1)] : null;
  const range = clip ? (trim[clip.id] ?? [0, clip.seconds]) : [0, 0];
  const total = clips.reduce((sum, c) => {
    const [s, e] = trim[c.id] ?? [0, c.seconds];
    return sum + (e - s);
  }, 0);
  const speedFactor = Number(speed.replace('x', ''));
  const aspect = ratios.find((r) => r.label === ratio)?.value ?? 9 / 16;

  const handlePickClip = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos', 'images'],
        quality: 0.85,
        videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium,
      });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        const rawDur = res.assets[0].duration;
        const dur = rawDur
          ? rawDur > 1000
            ? Math.round(rawDur / 100) / 10
            : Math.round(rawDur * 10) / 10
          : 15;
        const isImage = res.assets[0].type === 'image';
        const safe = await ensureReadableLocalFile(res.assets[0].uri, isImage ? 'jpg' : 'mp4');
        setClips([{ id: `c_${Date.now()}`, src: safe, seconds: dur }]);
      }
    } catch {}
  };

  useEffect(() => {
    if (params.src) {
      ensureReadableLocalFile(params.src, params.kind === 'photo' ? 'jpg' : 'mp4')
        .then((safeUri) => {
          if (safeUri && safeUri !== params.src) {
            setClips((prev) =>
              prev.map((c, i) => (i === 0 ? { ...c, src: safeUri } : c))
            );
          }
        })
        .catch(() => {});
    }
  }, [params.src, params.kind]);

  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const next = () => {
    setIsPaused(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (clips.length === 0 || !clips[0]?.src) {
      toast('Please select a video or photo first');
      return;
    }
    const firstClip = clips[0];
    const firstSrc = firstClip.src;
    const isPhoto =
      params.kind === 'photo' ||
      /\.(jpe?g|png|webp|heic|gif)(\?|$)/i.test(firstSrc) ||
      firstSrc.includes('images.unsplash.com') ||
      firstSrc.startsWith('data:image/');

    const clipTrim = trim[firstClip.id];
    const firstThumb = firstClip?.id ? clipThumbnails[firstClip.id] : undefined;
    const thumbUri =
      typeof firstThumb === 'string'
        ? firstThumb
        : typeof firstThumb?.uri === 'string'
        ? firstThumb.uri
        : undefined;

    const navMethod = params.draftId ? router.replace : router.push;
    navMethod({
      pathname: '/post',
      params: {
        draftId: params.draftId,
        src: firstSrc,
        thumbnail: params.thumbnail || thumbUri,
        kind: isPhoto ? 'photo' : 'video',
        filter: api.edit.filter,
        effect: api.edit.effect,
        trim: clipTrim ? JSON.stringify(clipTrim) : undefined,
        texts: api.edit.texts && api.edit.texts.length > 0 ? JSON.stringify(api.edit.texts) : undefined,
        adjustments: api.edit.adjust ? JSON.stringify(api.edit.adjust) : undefined,
        soundId: params.soundId,
        soundTitle: sound || params.soundTitle,
        soundAuthor: params.soundAuthor,
        aspectRatio: ratio,
      },
    } as any);
  };

  const selectTool = (label: Tool) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!clip) {
      toast('Please select a video or photo first');
      return;
    }
    if (label === 'Split') {
      if (clip.seconds < 4) {
        toast('This clip is too short to split');
        return;
      }
      const half = Math.round(clip.seconds / 2);
      const updated = [...clips];
      updated.splice(
        selected,
        1,
        { id: clip.id, src: clip.src, seconds: half },
        { id: `${clip.id}-b${Date.now()}`, src: clip.src, seconds: clip.seconds - half }
      );
      setClips(updated);
      toast(`Split clip ${selected + 1} at ${fmt(half)}`);
      setTool('Split');
      return;
    }
    if (label === 'Delete') {
      if (clips.length === 1) {
        toast('Keep at least one clip');
        return;
      }
      setClips(clips.filter((_, i) => i !== selected));
      setSelected(Math.max(0, selected - 1));
      toast('Clip deleted');
      setTool('Delete');
      return;
    }
    if (label === 'Rotate') {
      setRotation((r) => (r + 90) % 360);
      setTool('Rotate');
      return;
    }
    setTool(label);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent />

      {/* Header */}
      <View style={[styles.header, { paddingTop: topPadding + 6 }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.closeBtn}
        >
          <X size={22} color="#ffffff" />
        </Pressable>
        <Text style={styles.headerTitle}>Edit video</Text>
        <Pressable onPress={next} style={styles.nextBtn}>
          <Text style={styles.nextBtnText}>Next</Text>
        </Pressable>
      </View>

      {/* Preview Area */}
      <View style={styles.previewContainer}>
        {clip ? (
          <View
            style={[
              styles.canvasBox,
              {
                aspectRatio: aspect,
                transform: [{ rotate: `${rotation}deg` }],
              },
            ]}
          >
            <MediaCanvas
              src={clip.src}
              kind={params.kind || (clip.src && /\.(jpe?g|png|webp)(\?|$)/i.test(clip.src) ? 'photo' : 'video')}
              edit={api.edit}
              fit={ratio === 'Original' ? 'contain' : 'cover'}
              style={styles.canvas}
              editable={tool === 'Text'}
              trim={trim[clip.id]}
              paused={isPaused}
              onDurationChange={(dur) => {
                if (dur > 0 && Math.abs(clip.seconds - dur) > 0.5) {
                  const newDur = Math.round(dur * 10) / 10;
                  setClips((prev) =>
                    prev.map((c) =>
                      c.id === clip.id ? { ...c, seconds: newDur } : c
                    )
                  );
                }
              }}
              onThumbnailGenerated={(thumb) => {
                if (clip && thumb) {
                  setClipThumbnails((prev) => {
                    if (prev[clip.id]) return prev;
                    return { ...prev, [clip.id]: thumb };
                  });
                }
              }}
              selectedText={api.selectedText}
              onSelectText={api.setSelectedText}
              onMoveText={(id, x, y) => api.updateText(id, { x, y })}
            />
          </View>
        ) : (
          <Pressable
            onPress={handlePickClip}
            style={[
              styles.canvasBox,
              {
                aspectRatio: 9 / 16,
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: '#161616',
                borderRadius: 16,
              },
            ]}
          >
            <Upload size={32} color="#ffffff" />
            <Text style={{ color: '#ffffff', fontWeight: 'bold', marginTop: 12, fontSize: 16 }}>
              Tap to select video
            </Text>
            <Text style={{ color: '#888888', marginTop: 4, fontSize: 13 }}>
              Choose a video from your gallery
            </Text>
          </Pressable>
        )}

        {/* Video Total Duration Pill */}
        <View style={styles.durationPill}>
          <Text style={styles.durationPillText}>
            {fmt(total / speedFactor)} / 10:00
            {speed !== '1x' && <Text style={{ color: '#F5C542' }}> · {speed}</Text>}
          </Text>
        </View>

        {/* Sound Overlay Tag */}
        {(sound || voice === 'done') && (
          <View style={styles.soundTag}>
            <Music size={12} color="#ffffff" />
            <Text style={styles.soundTagText} numberOfLines={1}>
              {[sound, voice === 'done' ? 'Voice-over' : null].filter(Boolean).join(' · ')}
            </Text>
          </View>
        )}
      </View>

      {/* Bottom Timeline & Tools Area */}
      <View
        style={[
          styles.bottomSection,
          {
            paddingBottom:
              keyboardHeight > 0
                ? keyboardHeight + 8
                : insets.bottom + 12,
          },
        ]}
      >
        {/* Timeline Clips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.timelineList}
        >
          {clips.map((item, index) => {
            const isSelected = index === selected;
            const clipRange = trim[item.id] ?? [0, item.seconds];
            const clipDur = clipRange[1] - clipRange[0];
            return (
              <Pressable
                key={item.id}
                onPress={() => setSelected(index)}
                style={[
                  styles.timelineThumbBox,
                  isSelected && styles.timelineThumbSelected,
                ]}
              >
                <MediaCanvas
                  src={item.src}
                  edit={{ ...api.edit, texts: [] }}
                  style={{ width: '100%', height: '100%' }}
                  textScale={0.3}
                  isThumbnail
                  thumbnail={clipThumbnails[item.id]}
                />
                <Text style={styles.timelineDurationText}>{fmt(clipDur)}</Text>
              </Pressable>
            );
          })}
          <Pressable
            onPress={async () => {
              if (total >= 600) {
                toast('Videos can be up to 10 minutes');
                return;
              }
              try {
                const res = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ['videos', 'images'],
                  quality: 0.9,
                });
                if (!res.canceled && res.assets && res.assets.length > 0) {
                  const rawDur = res.assets[0].duration;
                  const dur = rawDur
                    ? rawDur > 1000
                      ? Math.round(rawDur / 100) / 10
                      : Math.round(rawDur * 10) / 10
                    : 15;
                  setClips((prev) => [
                    ...prev,
                    {
                      id: `c${Date.now()}`,
                      src: res.assets[0].uri,
                      seconds: dur,
                    },
                  ]);
                  setSelected(clips.length);
                  toast('Clip added');
                }
              } catch {}
            }}
            style={styles.addClipBtn}
          >
            <Plus size={18} color="rgba(255,255,255,0.7)" />
          </Pressable>
        </ScrollView>

        {/* Tool Context Controls Area */}
        <View style={styles.toolConfigBox}>
          {clip && mediaPanels.includes(tool) && (
            <MediaToolPanel
              src={clip.src}
              api={api}
              panel={tool as MediaPanel}
              tone="dark"
              thumbnail={clip ? clipThumbnails[clip.id] : undefined}
            />
          )}

          {tool === 'Trim' && clip && (
            <View style={styles.subToolBox}>
              <View style={styles.subToolHeaderRow}>
                <Text style={styles.subToolTitle}>Trim Clip {selected + 1}</Text>
                <Text style={styles.subToolSubtitle}>
                  {fmt(range[0])} – {fmt(range[1])} ({fmt(range[1] - range[0])})
                </Text>
              </View>

              {/* Quick Presets Row */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
              >
                {[
                  { label: 'Full clip', get: (sec: number) => [0, sec] },
                  { label: 'First 15s', get: (sec: number) => [0, Math.min(15, sec)] },
                  { label: 'First 30s', get: (sec: number) => [0, Math.min(30, sec)] },
                  { label: 'First 60s', get: (sec: number) => [0, Math.min(60, sec)] },
                  { label: 'Last 15s', get: (sec: number) => [Math.max(0, Number((sec - 15).toFixed(1))), sec] },
                ].map((preset) => (
                  <Pressable
                    key={preset.label}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      const [s, e] = preset.get(clip.seconds);
                      setTrim({ ...trim, [clip.id]: [s, e] });
                    }}
                    style={styles.trimPresetPill}
                  >
                    <Text style={styles.trimPresetPillText}>{preset.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* Visual Trim Bar with interactive touch seek */}
              <Pressable
                onPress={(e) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  const trackWidth = Dimensions.get('window').width - 64;
                  const tapX = Math.max(0, Math.min(e.nativeEvent.locationX, trackWidth));
                  const tapPercent = tapX / trackWidth;
                  const tapTime = Math.round(tapPercent * clip.seconds * 10) / 10;
                  const midPoint = (range[0] + range[1]) / 2;
                  if (tapTime < midPoint) {
                    setTrim({
                      ...trim,
                      [clip.id]: [Math.min(tapTime, Math.max(0, range[1] - 0.5)), range[1]],
                    });
                  } else {
                    setTrim({
                      ...trim,
                      [clip.id]: [range[0], Math.max(tapTime, Math.min(clip.seconds, range[0] + 0.5))],
                    });
                  }
                }}
                style={styles.trimBarContainer}
              >
                <View
                  style={[
                    styles.trimBarActive,
                    {
                      left: `${clip.seconds > 0 ? (range[0] / clip.seconds) * 100 : 0}%`,
                      width: `${clip.seconds > 0 ? Math.max(6, ((range[1] - range[0]) / clip.seconds) * 100) : 100}%`,
                    },
                  ]}
                />
              </Pressable>

              <View style={styles.trimButtonsRow}>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setTrim({
                      ...trim,
                      [clip.id]: [Math.max(0, Number((range[0] - 1).toFixed(1))), range[1]],
                    });
                  }}
                  style={styles.trimPill}
                >
                  <Text style={styles.trimPillText}>-1s In</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setTrim({
                      ...trim,
                      [clip.id]: [Math.min(range[1] - 0.5, Number((range[0] + 1).toFixed(1))), range[1]],
                    });
                  }}
                  style={styles.trimPill}
                >
                  <Text style={styles.trimPillText}>+1s In</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setTrim({
                      ...trim,
                      [clip.id]: [range[0], Math.max(range[0] + 0.5, Number((range[1] - 1).toFixed(1)))],
                    });
                  }}
                  style={styles.trimPill}
                >
                  <Text style={styles.trimPillText}>-1s Out</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setTrim({
                      ...trim,
                      [clip.id]: [range[0], Math.min(clip.seconds, Number((range[1] + 1).toFixed(1)))],
                    });
                  }}
                  style={styles.trimPill}
                >
                  <Text style={styles.trimPillText}>+1s Out</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    const newTrim = { ...trim };
                    delete newTrim[clip.id];
                    setTrim(newTrim);
                  }}
                  style={[styles.trimPill, { backgroundColor: '#333333' }]}
                >
                  <Text style={styles.trimPillText}>Reset</Text>
                </Pressable>
              </View>
            </View>
          )}

          {(tool === 'Split' || tool === 'Delete' || tool === 'Rotate') && (
            <Text style={styles.subToolDesc}>
              {tool === 'Split' && 'Tap Split to cut the selected clip in half.'}
              {tool === 'Delete' && 'Select a clip in the timeline and tap Delete to remove it.'}
              {tool === 'Rotate' && `Rotated ${rotation}°. Tap Rotate again to turn 90°.`}
            </Text>
          )}

          {tool === 'Crop' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
              {ratios.map((r) => (
                <Pressable
                  key={r.label}
                  onPress={() => setRatio(r.label)}
                  style={[styles.pill, ratio === r.label && styles.pillActive]}
                >
                  <Text style={[styles.pillText, ratio === r.label && styles.pillTextActive]}>
                    {r.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {tool === 'Speed' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
              {speeds.map((s) => (
                <Pressable
                  key={s}
                  onPress={() => setSpeed(s)}
                  style={[styles.pill, speed === s && styles.pillActive]}
                >
                  <Text style={[styles.pillText, speed === s && styles.pillTextActive]}>
                    {s}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {tool === 'Voice-over' && (
            <View style={styles.voiceRow}>
              <Pressable
                onPress={() => {
                  if (voice === 'recording') {
                    setVoice('done');
                    toast('Voice-over added');
                  } else {
                    setVoice('recording');
                  }
                }}
                style={styles.micCircle}
              >
                {voice === 'recording' ? (
                  <View style={styles.micStopSquare} />
                ) : (
                  <Mic size={20} color="#ffffff" />
                )}
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.voiceTitle}>
                  {voice === 'recording'
                    ? 'Recording...'
                    : voice === 'done'
                    ? 'Voice-over added'
                    : 'Record a voice-over'}
                </Text>
                <Text style={styles.voiceDesc}>
                  {voice === 'done' ? 'Tap to record again' : 'Plays over your video'}
                </Text>
              </View>
              {voice === 'done' && (
                <Pressable onPress={() => setVoice('idle')}>
                  <Text style={styles.removeText}>Remove</Text>
                </Pressable>
              )}
            </View>
          )}

          {tool === 'Sound' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillsRow}>
              {sounds.slice(0, 6).map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => setSound(sound === s.title ? null : s.title)}
                  style={[styles.pill, sound === s.title && styles.pillActive]}
                >
                  <Text style={[styles.pillText, sound === s.title && styles.pillTextActive]}>
                    {s.title}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {tool === 'Volume' && (
            <View style={styles.subToolBox}>
              <View style={styles.volumeRow}>
                <Text style={styles.volumeLabel}>Original audio</Text>
                <Pressable
                  onPress={() =>
                    setVolume((prev) => ({
                      ...prev,
                      original: Math.max(0, prev.original - 10),
                    }))
                  }
                  style={styles.stepBtn}
                >
                  <Text style={styles.stepBtnText}>-</Text>
                </Pressable>
                <Text style={styles.volumeValue}>{volume.original}%</Text>
                <Pressable
                  onPress={() =>
                    setVolume((prev) => ({
                      ...prev,
                      original: Math.min(100, prev.original + 10),
                    }))
                  }
                  style={styles.stepBtn}
                >
                  <Text style={styles.stepBtnText}>+</Text>
                </Pressable>
              </View>
              <View style={styles.volumeRow}>
                <Text style={styles.volumeLabel}>Added sound</Text>
                <Pressable
                  onPress={() =>
                    setVolume((prev) => ({
                      ...prev,
                      sound: Math.max(0, prev.sound - 10),
                    }))
                  }
                  style={styles.stepBtn}
                >
                  <Text style={styles.stepBtnText}>-</Text>
                </Pressable>
                <Text style={styles.volumeValue}>{volume.sound}%</Text>
                <Pressable
                  onPress={() =>
                    setVolume((prev) => ({
                      ...prev,
                      sound: Math.min(100, prev.sound + 10),
                    }))
                  }
                  style={styles.stepBtn}
                >
                  <Text style={styles.stepBtnText}>+</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* Horizontal Tools Palette */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.toolsList}
        >
          {tools.map((item) => {
            const isActive = tool === item.label;
            return (
              <Pressable
                key={item.label}
                onPress={() => selectTool(item.label)}
                style={styles.toolIconBtn}
              >
                <View
                  style={[
                    styles.toolIconCircle,
                    isActive && { backgroundColor: '#E51B2B' },
                  ]}
                >
                  <item.icon
                    size={20}
                    color="#ffffff"
                  />
                </View>
                <Text style={styles.toolLabel}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
    zIndex: 10,
  },
  closeBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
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
  previewContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    paddingHorizontal: 16,
    minHeight: 220,
  },
  canvasBox: {
    height: '100%',
    maxHeight: SCREEN_HEIGHT * 0.45,
    borderRadius: 16,
    overflow: 'hidden',
  },
  canvas: {
    width: '100%',
    height: '100%',
  },
  durationPill: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  durationPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  soundTag: {
    position: 'absolute',
    top: 8,
    left: 20,
    maxWidth: '65%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  soundTagText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
  bottomSection: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: '#000000',
    paddingTop: 12,
  },
  timelineList: {
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  timelineThumbBox: {
    width: 76,
    height: 52,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
    position: 'relative',
  },
  timelineThumbSelected: {
    borderColor: '#F5C542',
  },
  timelineDurationText: {
    position: 'absolute',
    bottom: 2,
    right: 4,
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  addClipBtn: {
    width: 44,
    height: 52,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolConfigBox: {
    minHeight: 88,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    marginHorizontal: 16,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
    justifyContent: 'center',
  },
  subToolBox: {
    gap: 10,
  },
  subToolHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subToolTitle: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  subToolSubtitle: {
    color: 'rgba(255, 255, 255, 0.65)',
    fontSize: 12,
  },
  trimPresetPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  trimPresetPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
  trimBarContainer: {
    height: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 5,
    overflow: 'hidden',
    position: 'relative',
    marginVertical: 4,
  },
  trimBarActive: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: '#E51B2B',
    borderRadius: 5,
  },
  trimButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  trimPill: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  trimPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
  },
  subToolDesc: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 13,
    textAlign: 'center',
  },
  pillsRow: {
    gap: 8,
    alignItems: 'center',
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  pillActive: {
    backgroundColor: '#E51B2B',
  },
  pillText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
    fontWeight: '600',
  },
  pillTextActive: {
    color: '#ffffff',
  },
  voiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  micCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E51B2B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micStopSquare: {
    width: 14,
    height: 14,
    backgroundColor: '#ffffff',
    borderRadius: 3,
  },
  voiceTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  voiceDesc: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 11,
    marginTop: 2,
  },
  removeText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 12,
    fontWeight: '600',
  },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  volumeLabel: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
    width: 110,
  },
  volumeValue: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    width: 44,
    textAlign: 'center',
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  toolsList: {
    paddingHorizontal: 16,
    gap: 14,
  },
  toolIconBtn: {
    alignItems: 'center',
    gap: 5,
    width: 50,
  },
  toolIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolLabel: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 10,
    fontWeight: '500',
  },
});
