import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { api } from './api/client';

// Configure how notifications display when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Request notification permission, obtain the Expo Push Token, and register it with our backend.
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#E11D48',
      });
    }

    if (!Device.isDevice) {
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      (Constants as any).easConfig?.projectId ||
      '6907f5b0-3e1f-41bd-8bd5-ca6dabe7f160';

    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
    const pushToken = tokenRes?.data;

    if (pushToken) {
      await api.registerPushToken(pushToken).catch(() => {});
      return pushToken;
    }
    return null;
  } catch (err) {
    console.warn('Push notification registration skipped:', err);
    return null;
  }
}

/**
 * Subscribe to notification taps so tapping a push opens the relevant chat or video.
 */
export function subscribeToNotificationResponses(): () => void {
  if (Platform.OS === 'web') return () => {};

  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as Record<string, any> | undefined;
    if (!data) return;

    if (data.type === 'message' && data.senderId) {
      router.push(`/messages/${data.senderId}` as any);
    } else if (data.videoId) {
      router.push(`/video/${data.videoId}` as any);
    } else if (data.type === 'follow' && data.actorId) {
      router.push(`/user/${data.actorId}` as any);
    } else {
      router.push('/(tabs)/inbox' as any);
    }
  });

  return () => {
    subscription.remove();
  };
}
