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
import { NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LangCode, languages, languageForCountry, translations } from '../data/i18n';
import { api } from '../services/api/client';

const UI_TRANSLATION_CACHE_PREFIX = '@laughhaus_ui_i18n_v1_';

const SUPPORTED_LANGS = new Set<LangCode>(languages.map((l) => l.code));

// #4: Synchronously detect device system language (e.g. German 'de_DE' -> 'de') on first launch
function detectSystemLanguage(): LangCode | null {
  try {
    let rawLocale: string | undefined;
    if (Platform.OS === 'ios') {
      const settings = NativeModules.SettingsManager?.settings;
      rawLocale =
        settings?.AppleLocale ||
        (Array.isArray(settings?.AppleLanguages) ? settings.AppleLanguages[0] : undefined);
    } else if (Platform.OS === 'android') {
      rawLocale = NativeModules.I18nManager?.localeIdentifier;
    }
    if (!rawLocale && typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
      rawLocale = Intl.DateTimeFormat().resolvedOptions().locale;
    }
    if (rawLocale && typeof rawLocale === 'string') {
      const prefix = rawLocale.toLowerCase().split(/[-_]/)[0] as LangCode;
      if (SUPPORTED_LANGS.has(prefix)) {
        return prefix;
      }
    }
  } catch {}
  return null;
}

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
  filteredKeywords: string[];
  textSize: number;
  captions: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  screenReader: boolean;
  dataSaver: boolean;
}

const detectedSystemLang = detectSystemLanguage();

const defaults: Preferences = {
  language: detectedSystemLang ?? 'en',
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
  filteredKeywords: ['nsfw', 'politics', 'spoiler'],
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
  translatingUi: boolean;
  autoChange: { language: LangCode; country: string } | null;
  clearAutoChange: () => void;
  t: (key: string, fallback?: string) => string;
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
  const [translatingUi, setTranslatingUi] = useState(false);
  const [dynamicDict, setDynamicDict] = useState<Record<string, string>>({});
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
    // #4: Prefer device system language first, but still detect IP country for Signup CountryPicker
    const sysLang = detectSystemLanguage();
    if (sysLang) {
      setPrefs((p) => {
        if (!p.autoLanguage || p.language === sysLang) return p;
        const next = { ...p, language: sysLang };
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    }

    setDetecting(true);
    const country = await detectCountry();
    setDetecting(false);
    if (!country) return;
    const ipLanguage = languageForCountry(country.code);
    const code = country.code.toUpperCase();
    setPrefs((p) => {
      const targetLang = sysLang ?? ipLanguage;
      if (!p.autoLanguage) {
        const next = { ...p, detectedCountry: country.name, detectedCountryCode: code };
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      }
      if (!sysLang && p.language !== targetLang) {
        setTimeout(() => setAutoChange({ language: targetLang, country: country.name }), 0);
      }
      const next = {
        ...p,
        detectedCountry: country.name,
        detectedCountryCode: code,
        language: targetLang,
      };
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

  // Dynamically fetch & cache translated UI dictionary for any selected non-English language
  useEffect(() => {
    const lang = prefs.language;
    if (!lang || lang === 'en') {
      setDynamicDict({});
      setTranslatingUi(false);
      return;
    }

    let cancelled = false;
    const cacheKey = `${UI_TRANSLATION_CACHE_PREFIX}${lang}`;

    (async () => {
      let cached: Record<string, string> = {};
      try {
        const raw = await AsyncStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            cached = parsed;
          }
        }
      } catch {}

      if (!cancelled) {
        setDynamicDict(cached);
      }

      const staticPack = translations[lang] || {};
      const enEntries = Object.entries(translations.en);
      const missingKeys: string[] = [];
      const missingTexts: string[] = [];

      for (const [k, enVal] of enEntries) {
        if (!staticPack[k] && !cached[k]) {
          missingKeys.push(k);
          missingTexts.push(enVal);
        }
      }

      if (missingKeys.length === 0) return;

      if (!cancelled) setTranslatingUi(true);
      try {
        const translated = await api.translateBatch(missingTexts, lang, 'en');
        if (cancelled) return;
        const merged: Record<string, string> = { ...cached };
        missingKeys.forEach((k, idx) => {
          const val = translated[idx]?.translatedText;
          if (val) merged[k] = val;
        });
        setDynamicDict(merged);
        AsyncStorage.setItem(cacheKey, JSON.stringify(merged)).catch(() => {});
      } catch (err) {
        console.warn(`Dynamic UI translation for ${lang} failed:`, err);
      } finally {
        if (!cancelled) setTranslatingUi(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [prefs.language]);

  const t = useCallback(
    (key: string, fallback?: string) =>
      dynamicDict[key] ??
      translations[prefs.language]?.[key] ??
      translations.en[key] ??
      fallback ??
      key,
    [prefs.language, dynamicDict]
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
      translatingUi,
      autoChange,
      clearAutoChange: () => setAutoChange(null),
      t,
    }),
    [prefs, setPref, setNotification, setLanguage, setAutoLanguage, applyCountry, detecting, translatingUi, autoChange, t]
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error('usePreferences must be used within PreferencesProvider');
  return context;
}
