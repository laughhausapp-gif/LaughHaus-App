import { Platform } from 'react-native';

export const Colors = {
  light: {
    bg: '#ffffff',
    surface: '#f7f7f8',
    surface2: '#eeeef0',
    brand: '#e51b2b',
    brandStrong: '#b51222',
    brandSoft: '#fdeaec',
    accent: '#f5c542',
    ink: '#111111',
    muted: '#6b7280',
    line: '#e5e7eb',
    overlay: 'rgba(17, 17, 17, 0.55)',
    // Backwards-compatible aliases
    text: '#111111',
    background: '#ffffff',
    backgroundElement: '#f7f7f8',
    backgroundSelected: '#eeeef0',
    textSecondary: '#6b7280',
  },
  dark: {
    bg: '#0b0b0f',
    surface: '#18181d',
    surface2: '#212128',
    brand: '#ff3045',
    brandStrong: '#e51b2b',
    brandSoft: '#2a1114',
    accent: '#ffd54a',
    ink: '#ffffff',
    muted: '#a1a1aa',
    line: '#27272a',
    overlay: 'rgba(0, 0, 0, 0.6)',
    // Backwards-compatible aliases
    text: '#ffffff',
    background: '#0b0b0f',
    backgroundElement: '#18181d',
    backgroundSelected: '#212128',
    textSecondary: '#a1a1aa',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'Inter, system-ui, sans-serif',
    serif: 'Georgia, serif',
    rounded: 'SF Pro Rounded, sans-serif',
    mono: 'monospace',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 70 }) ?? 0;
export const MaxContentWidth = 560;
