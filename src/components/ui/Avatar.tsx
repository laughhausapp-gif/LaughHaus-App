import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { BadgeCheck } from 'lucide-react-native';
import { resolveAsset } from '../../data/assets';
import { useTheme } from '../../contexts/ThemeContext';

interface AvatarProps {
  src?: string;
  alt?: string;
  size?: number;
  ring?: 'none' | 'story' | 'live';
}

export function Avatar({ src, size = 44, ring = 'none' }: AvatarProps) {
  const { colors } = useTheme();
  const source = resolveAsset(src);

  if (ring === 'none') {
    return (
      <View
        style={[
          styles.container,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.surface2,
          },
        ]}
      >
        <Image
          source={source}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          contentFit="cover"
          transition={200}
        />
      </View>
    );
  }

  const ringColor = ring === 'story' ? colors.brand : colors.accent;
  const innerSize = size - 6;

  return (
    <View
      style={[
        styles.ringContainer,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: ringColor,
        },
      ]}
    >
      <View
        style={[
          styles.innerContainer,
          {
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
            borderColor: colors.bg,
            backgroundColor: colors.surface2,
          },
        ]}
      >
        <Image
          source={source}
          style={{ width: innerSize - 4, height: innerSize - 4, borderRadius: (innerSize - 4) / 2 }}
          contentFit="cover"
          transition={200}
        />
      </View>
    </View>
  );
}

export function VerifiedBadge({ size = 16 }: { size?: number }) {
  const { colors } = useTheme();
  return <BadgeCheck size={size} color={colors.brand} fill={colors.brand} />;
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringContainer: {
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerContainer: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
