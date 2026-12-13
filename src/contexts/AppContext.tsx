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
import { AppState } from 'react-native';
import { Activity, ActivityType, User } from '../types';
import { currentUser as seedUser } from '../data/users';
import { activity as seedActivity } from '../data/inbox';
import { languageName } from '../data/i18n';
import { NotificationKey, usePreferences } from './PreferencesContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { api } from '../services/api/client';
import {
  registerForPushNotificationsAsync,
  subscribeToNotificationResponses,
} from '../services/notifications';

type NewNotification = Omit<Activity, 'id' | 'time' | 'unread'>;

export function formatBackendUser(u: any): User {
  if (!u) return seedUser;
  const cleanUsername = u.username ? u.username.replace(/^@+/, '') : 'user';
  const rawAvatar = typeof u.avatar === 'string' ? u.avatar : '';
  const safeAvatar =
    rawAvatar && !rawAvatar.startsWith('file://') && !rawAvatar.startsWith('content://')
      ? api.resolveMediaUrl(rawAvatar)
      : `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(cleanUsername)}`;
  return {
    id: u.id || seedUser.id,
    name: u.name || cleanUsername,
    username: cleanUsername,
    avatar: safeAvatar,
    verified: Boolean(u.verified),
    followers: u.followersCount != null && u.followersCount !== undefined
      ? (u.followersCount >= 1000 ? `${(u.followersCount / 1000).toFixed(1)}K` : String(u.followersCount))
      : '0',
    following: String(u.followingCount ?? 0),
    likes: u.likesCount != null && u.likesCount !== undefined
      ? (u.likesCount >= 1000 ? `${(u.likesCount / 1000).toFixed(1)}K` : String(u.likesCount))
      : '0',
    bio: u.bio ?? '',
    website: u.website ?? '',
    email: u.email ?? '',
    phone: u.phone ?? '',
    isFollowing: false,
    hasStory: false,
  };
}

export const guestUser: User = {
  id: 'guest',
  name: 'Guest',
  username: 'guest',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
  followers: '0',
  following: '0',
  likes: '0',
  bio: '',
  website: '',
};

interface AppContextValue {
  signedIn: boolean;
  isAuthReady: boolean;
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
  homeRefreshCount: number;
  triggerHomeRefresh: () => void;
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
  initialSignedIn = false,
}: {
  children: ReactNode;
  initialSignedIn?: boolean;
}) {
  const { prefs, autoChange, clearAutoChange, t } = usePreferences();
  const [signedIn, setSignedIn] = useState(initialSignedIn);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [user, setUser] = useState<User>(guestUser);
  const [authPromptVisible, setAuthPromptVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Activity[]>(seedActivity);
  const [remoteUnreadCount, setRemoteUnreadCount] = useState<number>(0);
  const [homeRefreshCount, setHomeRefreshCount] = useState<number>(0);
  const triggerHomeRefresh = useCallback(() => {
    setHomeRefreshCount((c) => c + 1);
  }, []);
  const timer = useRef<any>(null);
  const pendingAction = useRef<(() => void) | null>(null);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  // Restore authenticated session on boot & app start
  useEffect(() => {
    let mounted = true;
    async function restoreSession() {
      try {
        const storedToken = await api.getAuthToken();
        const storedUser = await api.getStoredUser();

        if (storedToken) {
          if (storedUser) {
            if (mounted) {
              setUser(formatBackendUser(storedUser));
              setSignedIn(true);
            }
          } else {
            if (mounted) {
              setSignedIn(true);
            }
          }
          await AsyncStorage.setItem(AUTH_STORAGE_KEY, 'true').catch(() => {});

          // #24: Background token refresh & profile sync so active users stay signed in
          api.refreshSession()
            .then((res) => {
              if (mounted && res?.user) {
                const formatted = formatBackendUser(res.user);
                setUser(formatted);
              }
            })
            .catch((err: any) => {
              const errMsg = String(err?.message || '');
              // Only sign out if specifically a 401 Unauthorized or expired token error
              if (errMsg.includes('401') || errMsg.includes('Unauthorized') || errMsg.includes('jwt expired')) {
                if (mounted) {
                  setSignedIn(false);
                  setUser(guestUser);
                  api.clearAuthToken().catch(() => {});
                  AsyncStorage.setItem(AUTH_STORAGE_KEY, 'false').catch(() => {});
                }
              }
              // If it was just a temporary network error or offline, DO NOT log user out!
            });
        } else {
          // No token exists, user is an unauthenticated guest
          if (mounted) {
            setSignedIn(false);
            setUser(guestUser);
          }
          await AsyncStorage.setItem(AUTH_STORAGE_KEY, 'false').catch(() => {});
        }
      } catch {
        if (mounted) {
          setSignedIn(false);
          setUser(guestUser);
        }
      } finally {
        if (mounted) {
          setIsAuthReady(true);
        }
      }
    }
    restoreSession();
    return () => {
      mounted = false;
    };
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

  const updateUser = useCallback((updater: User | ((prev: User) => User)) => {
    setUser((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      api.setStoredUser(next).catch(() => {});
      return next;
    });
  }, []);

  const signIn = useCallback((customUser?: any) => {
    if (customUser) {
      const formatted = formatBackendUser(customUser);
      setUser(formatted);
      api.setStoredUser(customUser).catch(() => {});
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
    setUser(guestUser);
    api.clearAuthToken().catch(() => {});
    AsyncStorage.setItem(AUTH_STORAGE_KEY, 'false').catch(() => {});
    AsyncStorage.removeItem('laughhaus.has_visited').catch(() => {});
    toast('Signed out');
  }, [toast]);

  const guard = useCallback(
    (action?: () => void) => {
      if (signedIn && user?.id && user.id !== 'guest') {
        action?.();
      } else {
        pendingAction.current = action ?? null;
        setAuthPromptVisible(true);
      }
    },
    [signedIn, user]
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

  // #14: Poll live unread notifications & direct messages for the Inbox tab badge
  const refreshUnreadCounts = useCallback(async () => {
    if (!signedIn || !user?.id || user.id === 'guest') {
      setRemoteUnreadCount(0);
      return;
    }
    try {
      const [notifs, convos] = await Promise.all([
        api.getNotifications().catch(() => []),
        api.getConversations().catch(() => []),
      ]);
      const unreadNotifs = Array.isArray(notifs)
        ? notifs.filter((n: any) => !n.read).length
        : 0;
      const unreadMsgs = Array.isArray(convos)
        ? convos.reduce((sum: number, c: any) => sum + (Number(c.unreadCount) || 0), 0)
        : 0;
      setRemoteUnreadCount(unreadNotifs + unreadMsgs);
    } catch {}
  }, [signedIn, user]);

  useEffect(() => {
    refreshUnreadCounts();
    if (!signedIn) return;
    registerForPushNotificationsAsync().catch(() => {});
    const unsubscribePushTap = subscribeToNotificationResponses();
    const poll = setInterval(refreshUnreadCounts, 25000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshUnreadCounts();
        api.refreshSession().catch(() => {});
      }
    });
    return () => {
      unsubscribePushTap();
      clearInterval(poll);
      sub.remove();
    };
  }, [signedIn, refreshUnreadCounts]);

  const markAllRead = useCallback(() => {
    setNotifications((list) => list.map((n) => ({ ...n, unread: false })));
    setRemoteUnreadCount(0);
    if (signedIn) {
      api.markNotificationsRead().catch(() => {});
    }
  }, [signedIn]);

  const unreadCount = useMemo(
    () => Math.max(remoteUnreadCount, notifications.filter((n) => n.unread).length),
    [remoteUnreadCount, notifications]
  );

  const value = useMemo(
    () => ({
      signedIn,
      isAuthReady,
      user,
      setUser: updateUser,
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
      homeRefreshCount,
      triggerHomeRefresh,
    }),
    [
      signedIn,
      isAuthReady,
      user,
      updateUser,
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
      homeRefreshCount,
      triggerHomeRefresh,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
