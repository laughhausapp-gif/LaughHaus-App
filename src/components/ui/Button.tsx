import React, { ReactNode } from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  StyleProp,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'accent' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  onPress?: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth,
  disabled,
  loading,
  accessibilityLabel,
  onPress,
  children,
  style,
  textStyle,
}: ButtonProps) {
  const { colors } = useTheme();

  const handlePress = () => {
    if (disabled || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress?.();
  };

  const getContainerStyle = (): ViewStyle => {
    let bg: string = colors.brand;
    let borderColor: string = 'transparent';
    let borderWidth = 0;

    switch (variant) {
      case 'primary':
        bg = colors.brand;
        break;
      case 'secondary':
        bg = colors.surface2;
        break;
      case 'ghost':
        bg = 'transparent';
        break;
      case 'outline':
        bg = 'transparent';
        borderColor = colors.line;
        borderWidth = 1;
        break;
      case 'accent':
        bg = colors.accent;
        break;
      case 'danger':
        bg = 'transparent';
        borderColor = colors.brand;
        borderWidth = 1;
        break;
    }

    let height = 40;
    let paddingHorizontal = 16;
    let borderRadius = 12;

    switch (size) {
      case 'sm':
        height = 32;
        paddingHorizontal = 12;
        borderRadius = 8;
        break;
      case 'md':
        height = 42;
        paddingHorizontal = 16;
        borderRadius = 12;
        break;
      case 'lg':
        height = 50;
        paddingHorizontal = 20;
        borderRadius = 14;
        break;
    }

    return {
      backgroundColor: bg,
      borderColor,
      borderWidth,
      height,
      paddingHorizontal,
      borderRadius,
      alignSelf: fullWidth ? 'stretch' : 'auto',
      width: fullWidth ? '100%' : undefined,
      opacity: disabled || loading ? 0.5 : 1,
    };
  };

  const getTextColor = (): string => {
    switch (variant) {
      case 'primary':
        return '#ffffff';
      case 'secondary':
        return colors.ink;
      case 'ghost':
      case 'outline':
        return colors.ink;
      case 'accent':
        return '#111111';
      case 'danger':
        return colors.brand;
      default:
        return '#ffffff';
    }
  };

  const fontSize = size === 'sm' ? 13 : size === 'lg' ? 16 : 14;

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.base,
        getContainerStyle(),
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={getTextColor()} size="small" />
      ) : typeof children === 'string' ? (
        <Text
          style={[
            styles.text,
            { color: getTextColor(), fontSize },
            textStyle,
          ]}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
  text: {
    fontWeight: '600',
    textAlign: 'center',
  },
});
