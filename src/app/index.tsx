import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  StatusBar,
  Dimensions,
  Platform,
  Animated,
  AppState,
  AppStateStatus,
  Modal,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Globe, Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useVideoPlayer, VideoView } from 'expo-video';
import { resolveAsset } from '../data/assets';
import { EulaModal } from '../components/auth/EulaModal';
import { TAGLINE } from '../data/brand';
import { languages, languageName } from '../data/i18n';
import { api } from '../services/api/client';
import { useApp } from '../contexts/AppContext';
import { usePreferences } from '../contexts/PreferencesContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const HAS_VISITED_KEY = 'laughhaus.has_visited';
const ONBOARDING_VIDEO = require('../../assets/images/LaughHaus-onboarding-screen.mp4');
const ONBOARDING_POSTER = require('../../assets/images/onboarding-poster.jpg');

export default function SplashScreen() {
  const insets = useSafeAreaInsets();
  const { signedIn, isAuthReady } = useApp();
  const { prefs, setLanguage } = usePreferences();
  const [checking, setChecking] = useState(true);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [eulaOpen, setEulaOpen] = useState(false);
  const posterOpacity = useRef(new Animated.Value(1)).current;

  const player = useVideoPlayer(ONBOARDING_VIDEO, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  // Crossfade from instant poster to video once video starts playing
  useEffect(() => {
    if (!player) return;

    let transitioned = false;
    const markVideoReady = () => {
      if (transitioned) return;
      transitioned = true;
      Animated.timing(posterOpacity, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }).start();
    };

    const statusSub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') {
        markVideoReady();
      }
    });

    const timeSub = player.addListener('timeUpdate', ({ currentTime }) => {
      if (currentTime > 0) {
        markVideoReady();
      }
    });

    const playingSub = player.addListener('playingChange', ({ isPlaying }) => {
      if (isPlaying) {
        markVideoReady();
      }
    });

    if (player.status === 'readyToPlay' || player.currentTime > 0 || player.playing) {
      markVideoReady();
    }

    // Safety fallback: if video takes longer than 1.2s to decode, fade poster
    const fallbackTimer = setTimeout(() => {
      markVideoReady();
    }, 1200);

    return () => {
      statusSub.remove();
      timeSub.remove();
      playingSub.remove();
      clearTimeout(fallbackTimer);
    };
  }, [player, posterOpacity]);

  // Autoplay video when returning to foreground
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        try {
          player.play();
        } catch {}
      }
    };
    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => sub.remove();
  }, [player]);

  useEffect(() => {
    let mounted = true;
    async function checkAuthAndRedirect() {
      try {
        const storedToken = await api.getAuthToken();
        const hasVisited = await AsyncStorage.getItem(HAS_VISITED_KEY);
        if (storedToken || hasVisited === 'true' || signedIn) {
          if (mounted) {
            router.replace('/(tabs)');
            return;
          }
        }
      } catch {
        // Fallback to displaying welcome screen
      } finally {
        if (mounted) {
          setChecking(false);
        }
      }
    }
    checkAuthAndRedirect();
    return () => {
      mounted = false;
    };
  }, [signedIn, isAuthReady]);

  const topPadding = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 28) : 0
  );

  const handleSignUp = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push('/signup' as any);
  };

  const handleLogin = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push('/login' as any);
  };

  const handleGuest = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    AsyncStorage.setItem(HAS_VISITED_KEY, 'true').catch(() => {});
    const doneOnboarding = await AsyncStorage.getItem('laughhaus.onboarding_interests_done').catch(() => null);
    if (doneOnboarding === 'true') {
      router.replace('/(tabs)');
    } else {
      router.replace('/onboarding-interests' as any);
    }
  };

  if (checking) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
        <Image
          source={ONBOARDING_POSTER}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          priority="high"
          cachePolicy="memory-disk"
        />
        <View style={styles.overlay} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Background Onboarding Video */}
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
      />

      {/* Instant high-res poster (frame 00:00) prevents any black/blank frame delay */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { opacity: posterOpacity },
        ]}
      >
        <Image
          source={ONBOARDING_POSTER}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          priority="high"
          cachePolicy="memory-disk"
        />
      </Animated.View>

      {/* Subtle Dark Overlay */}
      <View style={styles.overlay} />

      {/* Top Rounded Curved Shield behind logo & title */}
      <View style={styles.topCurvedShield} />

      <SafeAreaView style={[styles.safeArea, { paddingTop: topPadding }]} edges={['left', 'right', 'bottom']}>
        {/* #4: Manual Language Selector Pill accessible from Welcome Screen */}
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setLangModalOpen(true);
          }}
          style={{
            position: 'absolute',
            top: topPadding + 10,
            right: 16,
            zIndex: 20,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            backgroundColor: 'rgba(0,0,0,0.55)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.25)',
            paddingHorizontal: 12,
            paddingVertical: 7,
            borderRadius: 20,
          }}
        >
          <Globe size={15} color="#ffffff" />
          <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: '700' }}>
            {languageName(prefs.language)}
          </Text>
        </Pressable>

        <View style={styles.content}>
          {/* Logo & Welcome text */}
          <View style={styles.heroSection}>
            <Image
              source={resolveAsset('logo_white')}
              style={styles.logo}
              contentFit="contain"
            />
            <Text style={styles.title}>Welcome to LaughHaus</Text>
            <Text style={styles.tagline}>{TAGLINE}</Text>
            <Text style={styles.description}>
              Watch, create and share fun moments or videos that make you smile. Have fun!
            </Text>
          </View>

          {/* Action Buttons: Sign Up, Login, Continue as Guest */}
          <View style={styles.btnStack}>
            {/* Sign Up */}
            <Pressable
              onPress={handleSignUp}
              style={({ pressed }) => [
                styles.btn,
                styles.signUpBtn,
                pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={styles.btnText}>Sign Up</Text>
            </Pressable>

            {/* Login */}
            <Pressable
              onPress={handleLogin}
              style={({ pressed }) => [
                styles.btn,
                styles.loginBtn,
                pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={styles.btnText}>Login</Text>
            </Pressable>

            {/* Continue as Guest */}
            <Pressable
              onPress={handleGuest}
              style={({ pressed }) => [
                styles.btn,
                styles.guestBtn,
                pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={styles.btnText}>Continue as Guest</Text>
            </Pressable>

            {/* EULA & Terms Agreement Notice (Apple Guideline 1.2) */}
            <Pressable onPress={() => setEulaOpen(true)} style={{ paddingTop: 6, alignItems: 'center' }}>
              <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 12, textAlign: 'center', lineHeight: 17 }}>
                By continuing, you agree to LaughHaus{' '}
                <Text style={{ color: '#ffffff', fontWeight: '700', textDecorationLine: 'underline' }}>
                  Terms of Use & EULA
                </Text>
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>

      <EulaModal visible={eulaOpen} onClose={() => setEulaOpen(false)} />

      {/* Language Picker Modal (#4) */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 24 }}
          onPress={() => setLangModalOpen(false)}
        >
          <View style={{ backgroundColor: '#141418', borderRadius: 20, padding: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' }}>
            <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '800', marginBottom: 12 }}>
              Select Language
            </Text>
            {languages.map((lang) => {
              const active = prefs.language === lang.code;
              return (
                <Pressable
                  key={lang.code}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setLanguage(lang.code);
                    setLangModalOpen(false);
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 11,
                    paddingHorizontal: 10,
                    borderRadius: 10,
                    backgroundColor: active ? 'rgba(255,48,69,0.16)' : 'transparent',
                  }}
                >
                  <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: active ? '700' : '500' }}>
                    {lang.native} ({lang.name})
                  </Text>
                  {active && <Check size={16} color="#ff3045" />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111111',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.38)',
  },
  topCurvedShield: {
    position: 'absolute',
    top: -100,
    left: -SCREEN_WIDTH * 0.2,
    right: -SCREEN_WIDTH * 0.2,
    height: 350,
    borderBottomLeftRadius: SCREEN_WIDTH * 0.7,
    borderBottomRightRadius: SCREEN_WIDTH * 0.7,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 28,
  },
  heroSection: {
    alignItems: 'center',
    paddingTop: 16,
  },
  logo: {
    width: 100,
    height: 100,
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FF3045',
    textAlign: 'center',
    marginTop: 6,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    marginTop: 12,
    maxWidth: 320,
  },
  btnStack: {
    width: '100%',
    gap: 12,
  },
  btn: {
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  signUpBtn: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  loginBtn: {
    backgroundColor: '#E51B2B',
    shadowColor: '#E51B2B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  guestBtn: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    backgroundColor: 'transparent',
  },
});
