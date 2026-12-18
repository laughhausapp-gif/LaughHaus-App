import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  StyleSheet,
} from 'react-native';
import { Minus, Plus, Trash2 } from 'lucide-react-native';
import { MediaEditApi } from '../../hooks/useMediaEdit';
import { mediaEffects, mediaFilters, textColors, textStyles, defaultEdit } from '../../data/mediaFilters';
import { MediaCanvas } from './MediaCanvas';
import { TextStyle } from '../../types/media';
import { useTheme } from '../../contexts/ThemeContext';

export type MediaPanel = 'Filters' | 'Effects' | 'Adjust' | 'Text';

interface MediaToolPanelProps {
  src: string;
  api: MediaEditApi;
  panel: MediaPanel;
  tone?: 'dark' | 'light';
  thumbnail?: any;
}

export function MediaToolPanel({ src, api, panel, tone = 'light', thumbnail }: MediaToolPanelProps) {
  const { colors } = useTheme();
  const dark = tone === 'dark';
  const labelMuted = dark ? 'rgba(255, 255, 255, 0.65)' : colors.muted;
  const labelStrong = dark ? '#ffffff' : colors.ink;

  const [newText, setNewText] = useState('');
  const [activeStyle, setActiveStyle] = useState<TextStyle>('Classic');
  const [activeColor, setActiveColor] = useState(textColors[0]);
  const [activeSize, setActiveSize] = useState(24);

  const selectedTextLayer = api.edit.texts.find((t) => t.id === api.selectedText);

  useEffect(() => {
    if (selectedTextLayer) {
      setActiveStyle(selectedTextLayer.style);
      setActiveColor(selectedTextLayer.color);
      setActiveSize(selectedTextLayer.size || 24);
    }
  }, [selectedTextLayer?.id, selectedTextLayer?.style, selectedTextLayer?.color, selectedTextLayer?.size]);

  const applyTextSize = (nextSize: number) => {
    const clamped = Math.max(14, Math.min(52, Math.round(nextSize)));
    setActiveSize(clamped);
    if (selectedTextLayer) {
      api.updateText(selectedTextLayer.id, { size: clamped });
    }
  };

  if (panel === 'Filters') {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollList}
      >
        {mediaFilters.map((item) => {
          const active = api.edit.filter === item.name;
          return (
            <Pressable
              key={item.name}
              onPress={() => api.setFilter(item.name)}
              style={styles.filterBtn}
            >
              <View
                style={[
                  styles.filterThumb,
                  { borderColor: active ? colors.brand : 'transparent' },
                ]}
              >
                <MediaCanvas
                  src={src}
                  edit={{ ...defaultEdit, filter: item.name }}
                  style={styles.fullSize}
                  textScale={0.3}
                  isThumbnail={true}
                  thumbnail={thumbnail}
                  muted={true}
                />
              </View>
              <Text
                style={[
                  styles.filterLabel,
                  { color: active ? colors.brand : labelMuted, fontWeight: active ? '700' : '500' },
                ]}
                numberOfLines={1}
              >
                {item.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  }

  if (panel === 'Effects') {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollList}
      >
        {mediaEffects.map((item) => {
          const active = api.edit.effect === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => api.setEffect(item.id)}
              style={styles.filterBtn}
            >
              <View
                style={[
                  styles.filterThumb,
                  { borderColor: active ? '#F5C542' : 'transparent' },
                ]}
              >
                <MediaCanvas
                  src={src}
                  edit={{ ...api.edit, texts: [], effect: item.id }}
                  style={styles.fullSize}
                  textScale={0.3}
                  isThumbnail={true}
                  thumbnail={thumbnail}
                  muted={true}
                />
              </View>
              <Text
                style={[
                  styles.filterLabel,
                  { color: active ? '#F5C542' : labelMuted, fontWeight: active ? '700' : '500' },
                ]}
                numberOfLines={1}
              >
                {item.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  }

  if (panel === 'Adjust') {
    const rows: { key: 'brightness' | 'contrast' | 'saturation'; label: string }[] = [
      { key: 'brightness', label: 'Brightness' },
      { key: 'contrast', label: 'Contrast' },
      { key: 'saturation', label: 'Saturation' },
    ];

    return (
      <View style={styles.adjustContainer}>
        {rows.map((row) => {
          const val = api.edit.adjust[row.key];
          return (
            <View key={row.key} style={styles.adjustRow}>
              <Text style={[styles.adjustLabel, { color: labelStrong }]}>{row.label}</Text>
              <View style={styles.adjustControls}>
                <Pressable
                  onPress={() => api.setAdjust(row.key, Math.max(50, val - 10))}
                  style={[styles.stepBtn, { backgroundColor: dark ? 'rgba(255,255,255,0.1)' : colors.surface2 }]}
                >
                  <Text style={[styles.stepBtnText, { color: labelStrong }]}>-</Text>
                </Pressable>
                <Text style={[styles.adjustValue, { color: labelMuted }]}>
                  {val - 100 > 0 ? `+${val - 100}` : val - 100}
                </Text>
                <Pressable
                  onPress={() => api.setAdjust(row.key, Math.min(150, val + 10))}
                  style={[styles.stepBtn, { backgroundColor: dark ? 'rgba(255,255,255,0.1)' : colors.surface2 }]}
                >
                  <Text style={[styles.stepBtnText, { color: labelStrong }]}>+</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
    );
  }

  // Text Panel
  return (
    <View style={styles.textPanelContainer}>
      <View style={styles.textInputRow}>
        <TextInput
          placeholder="Add text to media..."
          placeholderTextColor={labelMuted}
          value={newText}
          onChangeText={setNewText}
          style={[
            styles.textInput,
            {
              backgroundColor: dark ? 'rgba(255,255,255,0.1)' : colors.surface2,
              color: labelStrong,
            },
          ]}
        />
        <Pressable
          onPress={() => {
            if (!newText.trim()) return;
            api.addText({
              text: newText.trim(),
              style: activeStyle,
              color: activeColor,
              size: activeSize,
            });
            setNewText('');
          }}
          disabled={!newText.trim()}
          style={({ pressed }) => [
            styles.addTextBtn,
            { backgroundColor: newText.trim() ? colors.brand : colors.surface2 },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Plus size={18} color={newText.trim() ? '#ffffff' : labelMuted} />
        </Pressable>
      </View>

      {/* Text Size Controls */}
      <View style={styles.sizeControlRow}>
        <Text style={[styles.sizeLabel, { color: labelMuted }]}>Size</Text>
        <Pressable
          onPress={() => applyTextSize(activeSize - 2)}
          style={[
            styles.sizeStepBtn,
            { backgroundColor: dark ? 'rgba(255,255,255,0.12)' : colors.surface2 },
          ]}
          hitSlop={6}
        >
          <Minus size={14} color={labelStrong} />
        </Pressable>
        <View style={styles.sizePresetsRow}>
          {[
            { label: 'S', value: 16 },
            { label: 'M', value: 24 },
            { label: 'L', value: 34 },
            { label: 'XL', value: 44 },
          ].map((preset) => {
            const isActive = Math.abs(activeSize - preset.value) <= 3;
            return (
              <Pressable
                key={preset.label}
                onPress={() => applyTextSize(preset.value)}
                style={[
                  styles.sizePresetPill,
                  isActive
                    ? { backgroundColor: colors.brand }
                    : { backgroundColor: dark ? 'rgba(255,255,255,0.1)' : colors.surface2 },
                ]}
              >
                <Text
                  style={[
                    styles.sizePresetText,
                    { color: isActive ? '#ffffff' : labelStrong },
                  ]}
                >
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={() => applyTextSize(activeSize + 2)}
          style={[
            styles.sizeStepBtn,
            { backgroundColor: dark ? 'rgba(255,255,255,0.12)' : colors.surface2 },
          ]}
          hitSlop={6}
        >
          <Plus size={14} color={labelStrong} />
        </Pressable>
        <Text style={[styles.sizeValueText, { color: labelMuted }]}>{activeSize}pt</Text>
      </View>

      {/* Style & Color pickers */}
      <View style={styles.stylePickerRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {textStyles.map((styleName) => (
            <Pressable
              key={styleName}
              onPress={() => {
                setActiveStyle(styleName);
                if (selectedTextLayer) {
                  api.updateText(selectedTextLayer.id, { style: styleName });
                }
              }}
              style={[
                styles.stylePill,
                activeStyle === styleName
                  ? { backgroundColor: colors.brand }
                  : { backgroundColor: dark ? 'rgba(255,255,255,0.1)' : colors.surface2 },
              ]}
            >
              <Text
                style={[
                  styles.stylePillText,
                  { color: activeStyle === styleName ? '#ffffff' : labelStrong },
                ]}
              >
                {styleName}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Colors */}
      <View style={styles.colorPickerRow}>
        {textColors.map((color) => (
          <Pressable
            key={color}
            onPress={() => {
              setActiveColor(color);
              if (selectedTextLayer) {
                api.updateText(selectedTextLayer.id, { color });
              }
            }}
            style={[
              styles.colorDot,
              { backgroundColor: color },
              activeColor === color && styles.colorDotActive,
            ]}
          />
        ))}
        {selectedTextLayer && (
          <Pressable
            onPress={() => api.removeText(selectedTextLayer.id)}
            style={styles.deleteTextBtn}
          >
            <Trash2 size={16} color={colors.brand} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollList: {
    paddingHorizontal: 8,
    gap: 12,
  },
  filterBtn: {
    alignItems: 'center',
    gap: 6,
    width: 60,
  },
  filterThumb: {
    width: 56,
    height: 64,
    borderRadius: 10,
    borderWidth: 2,
    overflow: 'hidden',
  },
  fullSize: {
    width: '100%',
    height: '100%',
  },
  filterLabel: {
    fontSize: 11,
    textAlign: 'center',
  },
  adjustContainer: {
    paddingHorizontal: 8,
    gap: 12,
  },
  adjustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  adjustLabel: {
    fontSize: 13,
    fontWeight: '600',
    width: 100,
  },
  adjustControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 18,
    fontWeight: '700',
  },
  adjustValue: {
    fontSize: 13,
    fontWeight: '600',
    width: 44,
    textAlign: 'center',
  },
  textPanelContainer: {
    gap: 10,
  },
  textInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sizeControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sizeLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  sizeStepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizePresetsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    justifyContent: 'center',
  },
  sizePresetPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  sizePresetText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sizeValueText: {
    fontSize: 11,
    fontWeight: '600',
    minWidth: 32,
    textAlign: 'right',
  },
  textInput: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  addTextBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stylePickerRow: {
    flexDirection: 'row',
  },
  stylePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  stylePillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  colorPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 2,
  },
  colorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  colorDotActive: {
    borderWidth: 2,
    borderColor: '#ffffff',
    transform: [{ scale: 1.15 }],
  },
  deleteTextBtn: {
    marginLeft: 'auto',
    padding: 6,
  },
});
