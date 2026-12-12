import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  StyleProp,
  ViewStyle,
  PanResponder,
} from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Sparkles, Film } from 'lucide-react-native';
import { MediaEdit, TextLayer } from '../../types/media';
import { resolveAsset } from '../../data/assets';
import { normalizeLocalMediaUri } from '../../services/api/client';

interface MediaCanvasProps {
  src: string;
  edit: MediaEdit;
  kind?: 'video' | 'photo';
  style?: StyleProp<ViewStyle>;
  fit?: 'cover' | 'contain';
  editable?: boolean;
  isThumbnail?: boolean;
  thumbnail?: any;
  muted?: boolean;
  paused?: boolean;
  trim?: [number, number];
  onDurationChange?: (duration: number) => void;
  onThumbnailGenerated?: (thumbnail: any) => void;
  selectedText?: string | null;
  onSelectText?: (id: string | null) => void;
  onMoveText?: (id: string, x: number, y: number) => void;
  textScale?: number;
}

function VideoLayer({
  src,
  fit,
  muted = false,
  paused = false,
  trim,
  onDurationChange,
  onThumbnailGenerated,
}: {
  src: string;
  fit: 'cover' | 'contain';
  muted?: boolean;
  paused?: boolean;
  trim?: [number, number];
  onDurationChange?: (duration: number) => void;
  onThumbnailGenerated?: (thumbnail: any) => void;
}) {
  const safeSrc = normalizeLocalMediaUri(src);
  const player = useVideoPlayer(safeSrc, (p) => {
    p.loop = true;
    p.timeUpdateEventInterval = 0.25;
    p.muted = Boolean(muted);
    p.volume = muted ? 0 : 1;
    if (trim && trim[0] > 0) {
      p.currentTime = trim[0];
    }
    if (!paused) {
      p.play();
    }
  });

  // Ensure player updates immediately if src prop changes
  React.useEffect(() => {
    if (!player || !safeSrc) return;
    try {
      player.replaceAsync(safeSrc).then(() => {
        if (!paused) player.play();
      }).catch(() => {});
    } catch {}
  }, [player, safeSrc, paused]);

  const trimStart = trim?.[0] ?? 0;
  React.useEffect(() => {
    if (!player) return;
    let isCancelled = false;
    let hasGenerated = false;

    const generateThumb = async () => {
      if (hasGenerated || !onThumbnailGenerated || typeof player.generateThumbnailsAsync !== 'function') return;
      try {
        const time = trimStart > 0 ? trimStart : 0;
        const thumbs = await player.generateThumbnailsAsync([time], {
          maxWidth: 240,
          maxHeight: 240,
        });
        if (!isCancelled && thumbs && thumbs.length > 0 && thumbs[0]) {
          hasGenerated = true;
          onThumbnailGenerated(thumbs[0]);
        }
      } catch {
        // Thumbnail extraction is a non-blocking progressive enhancement
      }
    };

    const sub = player.addListener('statusChange', (payload) => {
      if (payload.status === 'readyToPlay' && player.duration > 0) {
        onDurationChange?.(player.duration);
        generateThumb();
      } else if (payload.status === 'error') {
        console.warn('[VideoLayer] Error playing video:', src, payload.error);
      }
    });
    if (player.duration > 0) {
      onDurationChange?.(player.duration);
      generateThumb();
    }
    return () => {
      isCancelled = true;
      sub.remove();
    };
  }, [player, src, onDurationChange, onThumbnailGenerated, trimStart]);

  React.useEffect(() => {
    if (player) {
      player.muted = Boolean(muted);
      player.volume = muted ? 0 : 1;
    }
  }, [player, muted]);

  React.useEffect(() => {
    if (player) {
      if (paused) {
        player.pause();
      } else {
        player.play();
      }
    }
  }, [player, paused]);

  // Trim playback looping bounds
  React.useEffect(() => {
    if (!player || !trim) return;
    const [start, end] = trim;
    const sub = player.addListener('timeUpdate', (event) => {
      if (event.currentTime >= end) {
        player.currentTime = start;
        if (!paused) player.play();
      } else if (event.currentTime < start) {
        player.currentTime = start;
      }
    });
    return () => {
      sub.remove();
    };
  }, [player, trim, paused]);

  // When trim start changes, seek to it
  React.useEffect(() => {
    if (player && typeof trimStart === 'number') {
      player.currentTime = trimStart;
      if (!paused) player.play();
    }
  }, [player, trimStart, paused]);

  React.useEffect(() => {
    return () => {
      try {
        player.pause();
        player.muted = true;
        player.volume = 0;
      } catch {}
    };
  }, [player]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit={fit}
      nativeControls={false}
    />
  );
}

const sparkles = [
  { top: '14%', left: '18%', size: 18 },
  { top: '26%', left: '76%', size: 14 },
  { top: '58%', left: '12%', size: 12 },
  { top: '70%', left: '82%', size: 20 },
  { top: '42%', left: '52%', size: 10 },
];

export function MediaCanvas({
  src,
  edit,
  style,
  fit = 'cover',
  editable,
  kind,
  isThumbnail,
  thumbnail,
  muted,
  paused,
  trim,
  onDurationChange,
  onThumbnailGenerated,
  selectedText,
  onSelectText,
  onMoveText,
  textScale = 1,
}: MediaCanvasProps) {
  const isMirror = edit.effect === 'mirror';
  const isSplit = edit.effect === 'split';
  const isLetterbox = edit.effect === 'letterbox';
  const isVignette = edit.effect === 'vignette';
  const isSparkle = edit.effect === 'sparkle';
  const isGlow = edit.effect === 'glow';
  const isRetro = edit.effect === 'retro';

  const isVideo =
    kind === 'video' ||
    (Boolean(src) &&
      typeof src === 'string' &&
      kind !== 'photo' &&
      (src.toLowerCase().endsWith('.mp4') ||
        src.toLowerCase().endsWith('.mov') ||
        src.toLowerCase().endsWith('.m4v') ||
        src.includes('.mp4?') ||
        src.includes('.m3u8') ||
        src.startsWith('ph://') ||
        src.startsWith('content://')));

  const imageSource = resolveAsset(src);
  const thumbnailSource = thumbnail
    ? (typeof thumbnail === 'string' ? { uri: thumbnail } : thumbnail)
    : (!isVideo ? imageSource : null);

  // Compute filter overlay color if any
  let filterOverlayColor: string | null = null;
  switch (edit.filter) {
    case 'Warm':
      filterOverlayColor = 'rgba(255, 160, 40, 0.15)';
      break;
    case 'Golden':
      filterOverlayColor = 'rgba(245, 197, 66, 0.2)';
      break;
    case 'Cool':
      filterOverlayColor = 'rgba(47, 128, 237, 0.14)';
      break;
    case 'Vivid':
      filterOverlayColor = 'rgba(255, 40, 40, 0.08)';
      break;
    case 'Mono':
    case 'Noir':
      filterOverlayColor = 'rgba(30, 30, 30, 0.35)';
      break;
    case 'Fade':
      filterOverlayColor = 'rgba(255, 255, 255, 0.12)';
      break;
    case 'Film':
      filterOverlayColor = 'rgba(200, 160, 110, 0.18)';
      break;
    default:
      filterOverlayColor = null;
  }

  return (
    <View style={[styles.container, style]}>
      {/* Base Media (Video or Image/Thumbnail) */}
      <View
        style={[
          styles.imageWrapper,
          isMirror && { transform: [{ scaleX: -1 }] },
        ]}
      >
        {isVideo && !isThumbnail ? (
          <VideoLayer
            src={src}
            fit={fit}
            muted={Boolean(muted)}
            paused={paused}
            trim={trim}
            onDurationChange={onDurationChange}
            onThumbnailGenerated={onThumbnailGenerated}
          />
        ) : isSplit ? (
          <View style={styles.splitRow}>
            {thumbnailSource ? (
              <Image
                source={thumbnailSource}
                style={styles.splitImage}
                contentFit={fit}
              />
            ) : (
              <View style={[styles.splitImage, styles.thumbnailPlaceholder]}>
                <Film size={16} color="rgba(255,255,255,0.3)" />
              </View>
            )}
            <View style={styles.splitDivider} />
            {thumbnailSource ? (
              <Image
                source={thumbnailSource}
                style={styles.splitImage}
                contentFit={fit}
              />
            ) : (
              <View style={[styles.splitImage, styles.thumbnailPlaceholder]}>
                <Film size={16} color="rgba(255,255,255,0.3)" />
              </View>
            )}
          </View>
        ) : thumbnailSource ? (
          <Image
            source={thumbnailSource}
            style={styles.image}
            contentFit={fit}
          />
        ) : (
          <View style={[styles.image, styles.thumbnailPlaceholder]}>
            <Film size={20} color="rgba(255,255,255,0.3)" />
          </View>
        )}
      </View>

      {/* Filter Overlay */}
      {filterOverlayColor && (
        <View
          style={[styles.absoluteFill, { backgroundColor: filterOverlayColor }]}
          pointerEvents="none"
        />
      )}

      {/* Retro Effect Overlay */}
      {isRetro && (
        <View
          style={[styles.absoluteFill, { backgroundColor: 'rgba(245, 180, 50, 0.16)' }]}
          pointerEvents="none"
        >
          <View style={styles.scanlines} />
        </View>
      )}

      {/* Glow Effect */}
      {isGlow && (
        <View
          style={[styles.absoluteFill, { backgroundColor: 'rgba(255, 255, 255, 0.2)' }]}
          pointerEvents="none"
        />
      )}

      {/* Vignette Overlay */}
      {isVignette && (
        <View style={styles.vignette} pointerEvents="none" />
      )}

      {/* Letterbox Bars */}
      {isLetterbox && (
        <>
          <View style={styles.letterboxTop} pointerEvents="none" />
          <View style={styles.letterboxBottom} pointerEvents="none" />
        </>
      )}

      {/* Sparkles Effect */}
      {isSparkle &&
        sparkles.map((sp, idx) => (
          <View
            key={idx}
            style={[styles.sparkleItem, { top: sp.top as any, left: sp.left as any }]}
            pointerEvents="none"
          >
            <Sparkles size={sp.size * textScale} color="#FFF275" />
          </View>
        ))}

      {/* Text Layers (#5: Draggable when editable) */}
      {edit.texts.map((layer) => (
        <DraggableTextLayer
          key={layer.id}
          layer={layer}
          scale={textScale}
          editable={Boolean(editable)}
          isSelected={selectedText === layer.id}
          onSelect={() => editable && onSelectText?.(layer.id)}
          onMove={(nx, ny) => onMoveText?.(layer.id, nx, ny)}
        />
      ))}
    </View>
  );
}

function DraggableTextLayer({
  layer,
  scale,
  editable,
  isSelected,
  onSelect,
  onMove,
}: {
  layer: TextLayer;
  scale: number;
  editable: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onMove: (x: number, y: number) => void;
}) {
  const startPosRef = useRef({ x: layer.x, y: layer.y });
  const latestPosRef = useRef({ x: layer.x, y: layer.y });
  latestPosRef.current = { x: layer.x, y: layer.y };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => editable,
      onMoveShouldSetPanResponder: (_, gs) =>
        editable && (Math.abs(gs.dx) > 2 || Math.abs(gs.dy) > 2),
      onPanResponderGrant: () => {
        onSelect();
        startPosRef.current = { ...latestPosRef.current };
      },
      onPanResponderMove: (_, gs) => {
        const nextX = Math.max(-160, Math.min(160, startPosRef.current.x + gs.dx / (scale || 1)));
        const nextY = Math.max(-260, Math.min(260, startPosRef.current.y + gs.dy / (scale || 1)));
        onMove(nextX, nextY);
      },
    })
  ).current;

  return (
    <View
      {...(editable ? panResponder.panHandlers : {})}
      style={[
        styles.textWrapper,
        {
          transform: [
            { translateX: layer.x * scale },
            { translateY: layer.y * scale },
          ],
        },
        isSelected && styles.selectedTextBorder,
      ]}
    >
      <Pressable onPress={onSelect}>
        <RenderTextLayer layer={layer} scale={scale} />
      </Pressable>
    </View>
  );
}

function RenderTextLayer({ layer, scale }: { layer: TextLayer; scale: number }) {
  const size = Math.max(12, layer.size * scale);
  const darkText = layer.color === '#111111';

  if (layer.style === 'Highlight') {
    const light = ['#FFFFFF', '#F5C542'].includes(layer.color);
    return (
      <View
        style={[
          styles.highlightBg,
          {
            backgroundColor: layer.color,
            paddingHorizontal: 10 * scale,
            paddingVertical: 4 * scale,
            borderRadius: 8 * scale,
          },
        ]}
      >
        <Text
          style={[
            styles.baseText,
            {
              fontSize: size,
              color: light ? '#111111' : '#FFFFFF',
              fontWeight: '800',
            },
          ]}
        >
          {layer.text}
        </Text>
      </View>
    );
  }

  if (layer.style === 'Outline') {
    return (
      <Text
        style={[
          styles.baseText,
          {
            fontSize: size,
            color: layer.color,
            fontWeight: '900',
            textShadowColor: darkText ? '#FFFFFF' : '#000000',
            textShadowOffset: { width: 1.5, height: 1.5 },
            textShadowRadius: 2,
          },
        ]}
      >
        {layer.text}
      </Text>
    );
  }

  if (layer.style === 'Bold') {
    return (
      <Text
        style={[
          styles.baseText,
          {
            fontSize: size,
            color: layer.color,
            fontWeight: '900',
            textTransform: 'uppercase',
            textShadowColor: 'rgba(0,0,0,0.7)',
            textShadowOffset: { width: 0, height: 2 },
            textShadowRadius: 6,
          },
        ]}
      >
        {layer.text}
      </Text>
    );
  }

  // Classic
  return (
    <Text
      style={[
        styles.baseText,
        {
          fontSize: size,
          color: layer.color,
          fontWeight: '700',
          textShadowColor: darkText ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.7)',
          textShadowOffset: { width: 0, height: 2 },
          textShadowRadius: 6,
        },
      ]}
    >
      {layer.text}
    </Text>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrapper: {
    width: '100%',
    height: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  thumbnailPlaceholder: {
    backgroundColor: '#161616',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitRow: {
    flexDirection: 'row',
    width: '100%',
    height: '100%',
  },
  splitImage: {
    flex: 1,
    height: '100%',
  },
  splitDivider: {
    width: 2,
    backgroundColor: '#000000',
  },
  absoluteFill: {
    ...StyleSheet.absoluteFill,
  },
  scanlines: {
    ...StyleSheet.absoluteFill,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(0,0,0,0.15)',
  },
  vignette: {
    ...StyleSheet.absoluteFill,
    borderWidth: 24,
    borderColor: 'rgba(0,0,0,0.45)',
    borderRadius: 16,
  },
  letterboxTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '12%',
    backgroundColor: '#000000',
  },
  letterboxBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '12%',
    backgroundColor: '#000000',
  },
  sparkleItem: {
    position: 'absolute',
  },
  textWrapper: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  selectedTextBorder: {
    borderWidth: 1,
    borderColor: '#ffffff',
    borderStyle: 'dashed',
    borderRadius: 6,
  },
  baseText: {
    textAlign: 'center',
  },
  highlightBg: {
    alignSelf: 'center',
  },
});
