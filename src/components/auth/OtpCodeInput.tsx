import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Dimensions,
  Animated,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

interface OtpCodeInputProps {
  value: string;
  onChange: (val: string) => void;
  length?: number;
  autoFocus?: boolean;
  hasError?: boolean;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export function OtpCodeInput({
  value,
  onChange,
  length = 6,
  autoFocus = true,
  hasError = false,
}: OtpCodeInputProps) {
  const { colors, isDark } = useTheme();
  const inputRef = useRef<TextInput>(null);
  const [isFocused, setIsFocused] = useState(autoFocus);
  const cursorOpacity = useRef(new Animated.Value(1)).current;

  // Blinking cursor animation
  useEffect(() => {
    const blink = Animated.loop(
      Animated.sequence([
        Animated.timing(cursorOpacity, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(cursorOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ])
    );
    if (isFocused) {
      blink.start();
    } else {
      cursorOpacity.setValue(0);
    }
    return () => blink.stop();
  }, [isFocused, cursorOpacity]);

  const digits = value.split('');
  const activeIndex = Math.min(digits.length, length - 1);

  const handlePress = () => {
    inputRef.current?.focus();
  };

  // Calculate box width dynamically
  const totalHorizontalPadding = 48; // 24 on each side
  const gap = 8;
  const boxWidth = Math.floor(
    (SCREEN_WIDTH - totalHorizontalPadding - (length - 1) * gap) / length
  );

  return (
    <Pressable onPress={handlePress} style={styles.container}>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(text) => {
          const clean = text.replace(/\D/g, '').slice(0, length);
          onChange(clean);
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        autoFocus={autoFocus}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        style={styles.hiddenInput}
        caretHidden
      />

      <View style={styles.boxesRow}>
        {Array.from({ length }).map((_, index) => {
          const char = digits[index] || '';
          const isCurrent = isFocused && index === (digits.length < length ? digits.length : length - 1);
          const isFilled = Boolean(char);

          return (
            <View
              key={index}
              style={[
                styles.box,
                {
                  width: boxWidth,
                  height: 56,
                  backgroundColor: isDark ? '#1C1C1E' : '#F5F5F7',
                  borderColor: hasError
                    ? colors.brand
                    : isCurrent
                    ? colors.brand
                    : isDark
                    ? '#2C2C2E'
                    : '#E5E7EB',
                  borderWidth: isCurrent ? 2 : 1,
                },
              ]}
            >
              {char ? (
                <Text style={[styles.digit, { color: colors.ink }]}>{char}</Text>
              ) : isCurrent ? (
                <Animated.View
                  style={[
                    styles.cursor,
                    {
                      backgroundColor: colors.brand,
                      opacity: cursorOpacity,
                    },
                  ]}
                />
              ) : null}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
  },
  hiddenInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0.01,
  },
  boxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  box: {
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: {
    fontSize: 22,
    fontWeight: '700',
  },
  cursor: {
    width: 2,
    height: 24,
    borderRadius: 1,
  },
});
