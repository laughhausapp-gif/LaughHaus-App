import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../contexts/ThemeContext';
import { PreferencesProvider } from '../contexts/PreferencesContext';
import { AppProvider } from '../contexts/AppContext';
import { UploadProvider } from '../contexts/UploadContext';
import { AuthPromptModal } from '../components/auth/AuthPromptModal';
import { ToastBanner } from '../components/ui/ToastBanner';
import { BackgroundUploadBanner } from '../components/ui/BackgroundUploadBanner';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useEffect(() => {
    // Hide native splash screen once app root mounts
    const timeout = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 400);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
      <PreferencesProvider>
        <AppProvider>
          <UploadProvider>
            <StatusBar style="auto" />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="create/index"
                options={{ presentation: 'fullScreenModal', headerShown: false }}
              />
              <Stack.Screen
                name="create/photo"
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="create/meme"
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="camera"
                options={{ presentation: 'fullScreenModal', headerShown: false }}
              />
              <Stack.Screen
                name="editor"
                options={{ presentation: 'fullScreenModal', headerShown: false }}
              />
              <Stack.Screen
                name="post"
                options={{ headerShown: false }}
              />
              <Stack.Screen name="search" options={{ headerShown: false }} />
              <Stack.Screen
                name="story/[id]"
                options={{ presentation: 'fullScreenModal', headerShown: false }}
              />
              <Stack.Screen name="video/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="user/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="messages/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="sound/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="hashtag/[tag]" options={{ headerShown: false }} />
              <Stack.Screen name="login" options={{ presentation: 'modal', headerShown: false }} />
              <Stack.Screen name="signup" options={{ presentation: 'modal', headerShown: false }} />
              <Stack.Screen name="settings" options={{ headerShown: false }} />
              <Stack.Screen name="account" options={{ headerShown: false }} />
              <Stack.Screen name="studio" options={{ headerShown: false }} />
              <Stack.Screen name="live" options={{ headerShown: false }} />
              <Stack.Screen
                name="profile/edit"
                options={{ presentation: 'modal', headerShown: false }}
              />
              <Stack.Screen name="connections/[userId]" options={{ headerShown: false }} />
              <Stack.Screen name="connections/[userId]/[type]" options={{ headerShown: false }} />
            </Stack>
            <AuthPromptModal />
            <ToastBanner />
            <BackgroundUploadBanner />
          </UploadProvider>
        </AppProvider>
      </PreferencesProvider>
    </ThemeProvider>
    </SafeAreaProvider>
  );
}
