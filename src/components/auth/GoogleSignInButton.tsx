import React, { useEffect, useState } from 'react';
import { Pressable, Text, View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { useTheme } from '../../contexts/ThemeContext';

const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  '887589638355-o8fmmepa50ut54hk7k2osdn1dbnikhqk.apps.googleusercontent.com';

interface GoogleSignInButtonProps {
  label?: string;
  onError?: (msg: string) => void;
}

export function GoogleSignInButton(props: GoogleSignInButtonProps) {
  // Android-first rollout: only render on Android (keeps iOS compliant with Apple Guideline 4.8)
  if (Platform.OS !== 'android') {
    return null;
  }
  return <AndroidGoogleSignInButton {...props} />;
}

function getNativeGoogleSignin() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-google-signin/google-signin');
    return mod?.GoogleSignin ? mod : null;
  } catch {
    return null;
  }
}

function AndroidGoogleSignInButton({
  label = 'Continue with Google',
  onError,
}: GoogleSignInButtonProps) {
  const { colors } = useTheme();
  const { signIn, toast } = useApp();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const mod = getNativeGoogleSignin();
    if (!mod) return;
    try {
      mod.GoogleSignin.configure({
        webClientId: GOOGLE_WEB_CLIENT_ID,
        offlineAccess: false,
      });
    } catch (err) {
      console.warn('GoogleSignin.configure error:', err);
    }
  }, []);

  const handlePress = async () => {
    if (loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const mod = getNativeGoogleSignin();
    if (!mod) {
      const msg = 'Google Sign-In requires an installed app build (not Expo Go).';
      onError?.(msg);
      toast(msg);
      return;
    }

    const { GoogleSignin, statusCodes } = mod;
    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

      // Clear any stale cached Google session so the native account picker always opens cleanly
      await GoogleSignin.signOut().catch(() => {});

      const signInRes: any = await GoogleSignin.signIn();

      // User dismissed the native account picker
      if (signInRes?.type === 'cancelled') {
        setLoading(false);
        return;
      }

      let idToken: string | undefined =
        signInRes?.data?.idToken || signInRes?.idToken || undefined;
      let accessToken: string | undefined = undefined;

      if (!idToken) {
        try {
          const tokens = await GoogleSignin.getTokens();
          idToken = tokens?.idToken || undefined;
          accessToken = tokens?.accessToken || undefined;
        } catch {}
      }

      if (!idToken && !accessToken) {
        throw new Error('Google did not return a valid session token. Please try again.');
      }

      const res = await api.googleAuth({ idToken, accessToken });
      signIn(res.user);
      await AsyncStorage.setItem('laughhaus.has_visited', 'true').catch(() => {});
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast(`Welcome${res.user?.name ? `, ${res.user.name}` : ''}!`);

      if (res.isNewUser) {
        router.replace('/onboarding-interests' as any);
      } else {
        router.replace('/(tabs)');
      }
    } catch (err: any) {
      const code = err?.code;
      if (
        code === statusCodes?.SIGN_IN_CANCELLED ||
        code === 'SIGN_IN_CANCELLED' ||
        code === '12501'
      ) {
        // User cancelled — don't show an error banner
        return;
      }
      if (code === statusCodes?.IN_PROGRESS) {
        return;
      }
      const msg =
        code === statusCodes?.PLAY_SERVICES_NOT_AVAILABLE
          ? 'Google Play Services is not available on this device.'
          : err?.message || 'Google sign-in failed. Please try again.';
      onError?.(msg);
      toast(msg);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } finally {
      setLoading(false);
    }
  };

  return (
    <Pressable
      disabled={loading}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.btn,
        {
          borderColor: colors.line,
          backgroundColor: colors.bg,
          opacity: loading ? 0.65 : pressed ? 0.85 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.brand} />
      ) : (
        <View style={styles.inner}>
          <Text style={styles.googleG}>G</Text>
          <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    width: '100%',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleG: {
    fontSize: 18,
    fontWeight: '900',
    color: '#4285F4',
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
  },
});
