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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LangCode, languageForCountry, translations } from '../data/i18n';

export const notificationKeys = [
  'Likes',
  'Comments',
  'Followers',
  'Mentions',
  'Reposts',
  'Challenges',
  'Recommendations',
  'System updates',
] as const;
export type NotificationKey = (typeof notificationKeys)[number];

export interface Preferences {
  language: LangCode;
  autoLanguage: boolean;
  detectedCountry: string | null;
  detectedCountryCode: string | null;
  pauseAllNotifications: boolean;
  notifications: Record<NotificationKey, boolean>;
  privateAccount: boolean;
  activityStatus: boolean;
  allowDownloads: boolean;
  allowDuet: boolean;
  allowStitch: boolean;
  restrictedMode: boolean;
  personalized: boolean;
  interests: string[];
  textSize: number;
  captions: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  screenReader: boolean;
  dataSaver: boolean;
}

const defaults: Preferences = {
  language: 'en',
  autoLanguage: true,
  detectedCountry: null,
  detectedCountryCode: null,
  pauseAllNotifications: false,
  notifications: {
    Likes: true,
    Comments: true,
    Followers: true,
    Mentions: true,
    Reposts: true,
    Challenges: true,
    Recommendations: false,
    'System updates': true,
  },
  privateAccount: false,
  activityStatus: true,
  allowDownloads: false,
  allowDuet: true,
  allowStitch: true,
  restrictedMode: false,
  personalized: true,
  interests: ['Music', 'Travel', 'Animals'],
  textSize: 1,
  captions: true,
  reducedMotion: false,
  highContrast: false,
  screenReader: true,
  dataSaver: false,
};

const STORAGE_KEY = 'lh-preferences';

interface PreferencesValue {
  prefs: Preferences;
  setPref: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  setNotification: (key: NotificationKey, value: boolean) => void;
  setLanguage: (code: LangCode) => void;
  setAutoLanguage: (value: boolean) => void;
  applyCountry: (iso: string, name: string) => void;
  detecting: boolean;
  autoChange: { language: LangCode; country: string } | null;
  clearAutoChange: () => void;
  t: (key: string) => string;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

async function detectCountry(): Promise<{ code: string; name: string } | null> {
  const sources = [
    {
      url: 'https://ipapi.co/json/',
      read: (d: any) =>
        typeof d?.country_code === 'string'
          ? { code: d.country_code, name: String(d.country_name ?? d.country_code) }
          : null,
    },
    {
      url: 'https://ipwho.is/',
      read: (d: any) =>
        typeof d?.country_code === 'string'
          ? { code: d.country_code, name: String(d.country ?? d.country_code) }
          : null,
    },
  ];

  for (const source of sources) {
    try {
      const response = await fetch(source.url);
      if (!response.ok) continue;
      const data = await response.json();
      const result = source.read(data);
      if (result) return result;
    } catch {
      // try next
    }
  }
  return null;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(defaults);
  const [detecting, setDetecting] = useState(false);
  const [autoChange, setAutoChange] = useState<PreferencesValue['autoChange']>(null);
  const detected = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          setPrefs((prev) => ({
            ...prev,
            ...parsed,
            notifications: { ...prev.notifications, ...parsed.notifications },
          }));
        } catch {}
      }
    });
  }, []);

  const savePrefs = useCallback((updated: Preferences) => {
    setPrefs(updated);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
  }, []);

  const setPref = useCallback(
    <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
      setPrefs((p) => {
        const next = { ...p, [key]: value };
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    []
  );

  const setNotification = useCallback((key: NotificationKey, value: boolean) => {
    setPrefs((p) => {
      const next = { ...p, notifications: { ...p.notifications, [key]: value } };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const runDetection = useCallback(async () => {
    setDetecting(true);
    const country = await detectCountry();
    setDetecting(false);
    if (!country) return;
    const language = languageForCountry(country.code);
    const code = country.code.toUpperCase();
    setPrefs((p) => {
      if (!p.autoLanguage) return { ...p, detectedCountry: country.name, detectedCountryCode: code };
      if (p.language !== language) {
        setTimeout(() => setAutoChange({ language, country: country.name }), 0);
      }
      const next = { ...p, detectedCountry: country.name, detectedCountryCode: code, language };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const applyCountry = useCallback((iso: string, name: string) => {
    const language = languageForCountry(iso);
    setPrefs((p) => {
      if (!p.autoLanguage || p.language === language) return p;
      setTimeout(() => setAutoChange({ language, country: name }), 0);
      const next = { ...p, language };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  useEffect(() => {
    if (detected.current || !prefs.autoLanguage) return;
    detected.current = true;
    void runDetection();
  }, [prefs.autoLanguage, runDetection]);

  const setLanguage = useCallback((code: LangCode) => {
    setPrefs((p) => {
      const next = { ...p, language: code, autoLanguage: false };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const setAutoLanguage = useCallback(
    (value: boolean) => {
      setPrefs((p) => {
        const next = { ...p, autoLanguage: value };
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
      if (value) {
        detected.current = true;
        void runDetection();
      }
    },
    [runDetection]
  );

  const t = useCallback(
    (key: string) => translations[prefs.language]?.[key] ?? translations.en[key] ?? key,
    [prefs.language]
  );

  const value = useMemo(
    () => ({
      prefs,
      setPref,
      setNotification,
      setLanguage,
      setAutoLanguage,
      applyCountry,
      detecting,
      autoChange,
      clearAutoChange: () => setAutoChange(null),
      t,
    }),
    [prefs, setPref, setNotification, setLanguage, setAutoLanguage, applyCountry, detecting, autoChange, t]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error('usePreferences must be used within PreferencesProvider');
  return context;
}
