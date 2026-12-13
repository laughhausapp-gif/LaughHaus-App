import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { resolveAsset } from '../../data/assets';
import { useTheme } from '../../contexts/ThemeContext';
import { useApp } from '../../contexts/AppContext';

export function AuthPromptModal() {
  const { colors, isDark } = useTheme();
  const { authPromptVisible, dismissAuthPrompt } = useApp();

  const handleSignIn = () => {
    dismissAuthPrompt();
    router.push('/login' as any);
  };

  const handleSignUp = () => {
    dismissAuthPrompt();
    router.push('/signup' as any);
  };

  return (
    <BottomSheet open={authPromptVisible} onClose={dismissAuthPrompt}>
      <View style={styles.container}>
        <Image
          source={resolveAsset(isDark ? 'logo_white' : 'logo')}
          style={styles.logo}
          contentFit="contain"
        />

        <Text style={[styles.title, { color: colors.ink }]}>Join LaughHaus</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          Like, comment, share, and post fun moments with creators around the world.
        </Text>

        <View style={styles.btnStack}>
          <Button variant="primary" size="lg" fullWidth onPress={handleSignUp}>
            Create an Account
          </Button>
          <Button variant="secondary" size="lg" fullWidth onPress={handleSignIn}>
            Log In
          </Button>
          <Button variant="ghost" size="md" fullWidth onPress={dismissAuthPrompt}>
            Maybe later
          </Button>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
  },
  logo: {
    width: 64,
    height: 64,
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
    maxWidth: 280,
  },
  btnStack: {
    width: '100%',
    gap: 10,
    marginTop: 24,
  },
});
