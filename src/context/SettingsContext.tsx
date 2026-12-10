import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { libraryRepository } from '../db/repository';
import { DEFAULT_SETTINGS, type AppSettings } from '../domain/types';
import { TmdbProvider } from '../providers/tmdb';
import { resolveLocale } from '../i18n/messages';

interface SettingsContextValue {
  settings: AppSettings;
  loading: boolean;
  tmdb: TmdbProvider;
  updateSettings: (changes: Partial<AppSettings>) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

/** Seeds the key from Vite env only for local dev convenience. */
function envDefaults(): Partial<AppSettings> {
  const key = import.meta.env.VITE_TMDB_API_KEY as string | undefined;
  return key ? { tmdbApiKey: key } : {};
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_SETTINGS, ...envDefaults() });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    libraryRepository.getSettings().then((stored) => {
      if (!active) return;
      setSettings((current) => ({ ...current, ...stored }));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = resolveLocale(settings.locale);
    const system = window.matchMedia?.('(prefers-color-scheme: light)');
    const apply = () => {
      const light = settings.theme === 'light' || (settings.theme === 'system' && system?.matches);
      root.dataset.theme = light ? 'light' : 'dark';
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', light ? '#f5f5f7' : '#000000');
    };
    apply();
    system?.addEventListener?.('change', apply);
    return () => system?.removeEventListener?.('change', apply);
  }, [settings.theme, settings.locale]);

  const updateSettings = useCallback(
    async (changes: Partial<AppSettings>) => {
      const next = { ...settings, ...changes, id: 'app' as const };
      setSettings(next);
      await libraryRepository.saveSettings(next);
    },
    [settings],
  );

  const tmdb = useMemo(
    () => new TmdbProvider(settings.tmdbApiKey, settings.watchProviderRegion),
    [settings.tmdbApiKey, settings.watchProviderRegion],
  );

  const value = useMemo(
    () => ({ settings, loading, tmdb, updateSettings }),
    [settings, loading, tmdb, updateSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within a SettingsProvider');
  return ctx;
}
