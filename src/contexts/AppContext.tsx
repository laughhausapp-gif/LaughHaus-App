import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Activity, ActivityType, User } from '../types';
import { currentUser as seedUser } from '../data/users';
import { activity as seedActivity } from '../data/inbox';
import { languageName } from '../data/i18n';
import { NotificationKey, usePreferences } from './PreferencesContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { api } from '../services/api/client';

type NewNotification = Omit<Activity, 'id' | 'time' | 'unread'>;

export function formatBackendUser(u: any): User {
  if (!u) return seedUser;
  return {
    id: u.id || seedUser.id,
    name: u.name || seedUser.name,
    username: u.username ? (u.username.startsWith('@') ? u.username : `@${u.username}`) : seedUser.username,
    avatar: u.avatar || seedUser.avatar,
    verified: u.verified ?? seedUser.verified,
    followers: u.followersCount ? `${(u.followersCount / 1000).toFixed(1)}K` : seedUser.followers,
    following: String(u.followingCount ?? seedUser.following),
    likes: u.likesCount ? `${(u.likesCount / 1000).toFixed(1)}K` : seedUser.likes,
    bio: u.bio ?? seedUser.bio,
    website: u.website ?? seedUser.website,
    isFollowing: false,
    hasStory: false,
  };
}

interface AppContextValue {
  signedIn: boolean;
  user: User;
  setUser: (user: User) => void;
  signIn: (customUser?: any) => void;
  signOut: () => void;
  guard: (action?: () => void) => void;
  authPromptVisible: boolean;
  dismissAuthPrompt: () => void;
  toast: (message: string) => void;
  toastMessage: string | null;
  notifications: Activity[];
  unreadCount: number;
  notify: (item: NewNotification, delayMs?: number) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
}

const typeToSetting: Record<ActivityType, NotificationKey | null> = {
  like: 'Likes',
  comment: 'Comments',
  follow: 'Followers',
  mention: 'Mentions',
  repost: 'Reposts',
  challenge: 'Challenges',
  live: null,
  system: 'System updates',
};

const AppContext = createContext<AppContextValue | null>(null);

const AUTH_STORAGE_KEY = 'laughhaus.auth_state';

export function AppProvider({
  children,
  initialSignedIn = true,
}: {
  children: ReactNode;
  initialSignedIn?: boolean;
}) {
  const { prefs, autoChange, clearAutoChange, t } = usePreferences();
  const [signedIn, setSignedIn] = useState(initialSignedIn);
  const [user, setUser] = useState<User>(seedUser);
  const [authPromptVisible, setAuthPromptVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Activity[]>(seedActivity);
  const timer = useRef<any>(null);
  const pendingAction = useRef<(() => void) | null>(null);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  // Restore authenticated session on boot
  useEffect(() => {
    async function restoreSession() {
      try {
        const storedUser = await api.getStoredUser();
        const storedToken = await api.getAuthToken();
        const hasAuthState = await AsyncStorage.getItem(AUTH_STORAGE_KEY);

        if (storedToken && storedUser) {
          setUser(formatBackendUser(storedUser));
          setSignedIn(true);
        } else if (hasAuthState !== null) {
          setSignedIn(hasAuthState === 'true');
        }

        // Background revalidation
        if (storedToken) {
          api.getMe()
            .then((res) => {
              if (res?.user) {
                const formatted = formatBackendUser(res.user);
                setUser(formatted);
                api.setStoredUser(res.user);
              }
            })
            .catch(() => {
              // Token might be expired
            });
        }
      } catch {
        // Fallback to initial
      }
    }
    restoreSession();
  }, []);

  const toast = useCallback((text: string) => {
    setToastMessage(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastMessage(null), 2500);
  }, []);

  useEffect(() => {
    if (!autoChange) return;
    toast(`${t('lang.changed')} ${languageName(autoChange.language)} · ${autoChange.country}`);
    clearAutoChange();
  }, [autoChange, clearAutoChange, t, toast]);

  const signIn = useCallback((customUser?: any) => {
    if (customUser) {
      const formatted = formatBackendUser(customUser);
      setUser(formatted);
    }
    setSignedIn(true);
    AsyncStorage.setItem(AUTH_STORAGE_KEY, 'true').catch(() => {});
    setAuthPromptVisible(false);
    if (pendingAction.current) {
      const action = pendingAction.current;
      pendingAction.current = null;
      action();
    }
  }, []);

  const signOut = useCallback(() => {
    setSignedIn(false);
    setUser(seedUser);
    api.clearAuthToken().catch(() => {});
    AsyncStorage.setItem(AUTH_STORAGE_KEY, 'false').catch(() => {});
    toast('Signed out');
  }, [toast]);

  const guard = useCallback(
    (action?: () => void) => {
      if (signedIn) {
        action?.();
      } else {
        pendingAction.current = action ?? null;
        setAuthPromptVisible(true);
      }
    },
    [signedIn]
  );

  const dismissAuthPrompt = useCallback(() => {
    setAuthPromptVisible(false);
    pendingAction.current = null;
  }, []);

  const notify = useCallback((item: NewNotification, delayMs = 0) => {
    setTimeout(() => {
      const current = prefsRef.current;
      const setting = typeToSetting[item.type as ActivityType];
      const entry: Activity = {
        ...item,
        id: `n${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
        time: 'now',
        unread: true,
      };
      setNotifications((list) => [entry, ...list]);
      if (current.pauseAllNotifications || (setting && !(current.notifications as any)[setting])) return;
      toast(item.text);
    }, delayMs);
  }, [toast]);

  const markRead = useCallback((id: string) => {
    setNotifications((list) => list.map((n) => (n.id === id ? { ...n, unread: false } : n)));
  }, []);

  const markAllRead = useCallback(() => {
    setNotifications((list) => list.map((n) => ({ ...n, unread: false })));
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const value = useMemo(
    () => ({
      signedIn,
      user,
      setUser,
      signIn,
      signOut,
      guard,
      authPromptVisible,
      dismissAuthPrompt,
      toast,
      toastMessage,
      notifications,
      unreadCount,
      notify,
      markRead,
      markAllRead,
    }),
    [
      signedIn,
      user,
      signIn,
      signOut,
      guard,
      authPromptVisible,
      dismissAuthPrompt,
      toast,
      toastMessage,
      notifications,
      unreadCount,
      notify,
      markRead,
      markAllRead,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
