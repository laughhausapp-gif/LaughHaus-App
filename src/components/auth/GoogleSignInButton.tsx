import React, { useEffect, useState } from 'react';
import { Pressable, Text, View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { api } from '../../services/api/client';
import { useApp } from '../../contexts/AppContext';
import { useTheme } from '../../contexts/ThemeContext';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_ANDROID_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ||
  '887589638355-7oflevc40lsk0ncod6a5v45k3ejqsqpv.apps.googleusercontent.com';

// Google Android OAuth 2.0 requires the reversed client ID scheme (or verified package scheme),
// NOT the generic app scheme ("laughhausnewapp://") which causes Error 400: invalid_request.
const GOOGLE_ANDROID_REVERSED_SCHEME = `com.googleusercontent.apps.${GOOGLE_ANDROID_CLIENT_ID.replace(
  '.apps.googleusercontent.com',
  ''
)}`;
const GOOGLE_ANDROID_REDIRECT_URI = `${GOOGLE_ANDROID_REVERSED_SCHEME}:/oauth2redirect/google`;

interface GoogleSignInButtonProps {
  label?: string;
  onError?: (msg: string) => void;
}

export function GoogleSignInButton(props: GoogleSignInButtonProps) {
  // Android-first rollout: guard BEFORE calling Google.useAuthRequest so iOS & Web never throw
  if (Platform.OS !== 'android') {
    return null;
  }
  return <AndroidGoogleSignInButton {...props} />;
}

function AndroidGoogleSignInButton({
  label = 'Continue with Google',
  onError,
}: GoogleSignInButtonProps) {
  const { colors } = useTheme();
  const { signIn, toast } = useApp();
  const [loading, setLoading] = useState(false);

  const [request, response, promptAsync] = Google.useAuthRequest({
    androidClientId: GOOGLE_ANDROID_CLIENT_ID,
    redirectUri: GOOGLE_ANDROID_REDIRECT_URI,
    scopes: ['profile', 'email'],
  });

  useEffect(() => {
    if (!response) return;

    if (response.type === 'success') {
      const idToken = response.authentication?.idToken;
      const accessToken = response.authentication?.accessToken;

      if (!idToken && !accessToken) {
        onError?.('Google did not return a valid session token. Please try again.');
        return;
      }

      setLoading(true);
      api
        .googleAuth({ idToken: idToken || undefined, accessToken: accessToken || undefined })
        .then(async (res) => {
          signIn(res.user);
          await AsyncStorage.setItem('laughhaus.has_visited', 'true').catch(() => {});
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          toast(`Welcome${res.user?.name ? `, ${res.user.name}` : ''}!`);

          if (res.isNewUser) {
            router.replace('/onboarding-interests' as any);
          } else {
            router.replace('/(tabs)');
          }
        })
        .catch((err: any) => {
          const msg = err?.message || 'Google sign-in failed. Please try again.';
          onError?.(msg);
          toast(msg);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        })
        .finally(() => {
          setLoading(false);
        });
    } else if (response.type === 'error') {
      const msg = response.error?.message || 'Google sign-in was interrupted. Please try again.';
      onError?.(msg);
    }
  }, [response, signIn, toast, onError]);

  return (
    <Pressable
      disabled={!request || loading}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        promptAsync();
      }}
      style={({ pressed }) => [
        styles.btn,
        {
          borderColor: colors.line,
          backgroundColor: colors.bg,
          opacity: !request || loading ? 0.65 : pressed ? 0.85 : 1,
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
