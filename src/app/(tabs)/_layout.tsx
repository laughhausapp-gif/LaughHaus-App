import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs, router } from 'expo-router';
import { Home, Compass, Plus, Inbox, User } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useApp } from '../../contexts/AppContext';

export default function TabLayout() {
  const { colors, isDark } = useTheme();
  const { t } = usePreferences();
  const { unreadCount, triggerHomeRefresh } = useApp();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 20 : 8);
  const tabBarHeight = 58 + bottomInset;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: isDark ? '#000000' : '#ffffff',
          borderTopColor: isDark ? '#1f1f23' : '#e5e7eb',
          borderTopWidth: 1,
          height: tabBarHeight,
          paddingTop: 8,
          paddingBottom: bottomInset,
        },
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: isDark ? 'rgba(255,255,255,0.6)' : colors.muted,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.home') || 'Home',
          tabBarIcon: ({ color, size }) => <Home size={22} color={color} strokeWidth={2.2} />,
        }}
        listeners={{
          tabPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            triggerHomeRefresh();
          },
        }}
      />

      <Tabs.Screen
        name="discover"
        options={{
          title: t('nav.discover') || 'Discover',
          tabBarIcon: ({ color, size }) => <Compass size={22} color={color} strokeWidth={2.2} />,
        }}
        listeners={{
          tabPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          },
        }}
      />

      <Tabs.Screen
        name="create-tab"
        options={{
          title: '',
          tabBarLabel: () => null,
          tabBarIcon: () => (
            <View style={[styles.createBtn, { backgroundColor: colors.brand }]}>
              <Plus size={22} color="#ffffff" strokeWidth={2.8} />
            </View>
          ),
          tabBarButton: ({ ref: _ref, style, ...props }) => (
            <Pressable
              {...props}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                router.push('/create' as any);
              }}
              style={[style, styles.createBtnWrap]}
            >
              <View
                style={[
                  styles.createBtn,
                  { backgroundColor: colors.brand },
                ]}
              >
                <Plus size={22} color="#ffffff" strokeWidth={2.8} />
              </View>
            </Pressable>
          ),
        }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            router.push('/create' as any);
          },
        }}
      />

      <Tabs.Screen
        name="inbox"
        options={{
          title: t('nav.inbox') || 'Inbox',
          tabBarIcon: ({ color, size }) => (
            <View style={{ position: 'relative' }}>
              <Inbox size={22} color={color} strokeWidth={2.2} />
              {unreadCount > 0 && (
                <View style={[styles.badge, { backgroundColor: colors.brand }]}>
                  <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </View>
          ),
        }}
        listeners={{
          tabPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          },
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: t('nav.profile') || 'Profile',
          tabBarIcon: ({ color, size }) => <User size={22} color={color} strokeWidth={2.2} />,
        }}
        listeners={{
          tabPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          },
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  createBtnWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createBtn: {
    width: 48,
    height: 32,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
});
