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
import { ProviderRegistry } from '../providers/registry';
import { accentForTheme } from '../domain/accent';
import { bcp47 } from '../i18n/messages';

interface SettingsContextValue {
  settings: AppSettings;
  loading: boolean;
  registry: ProviderRegistry;
  updateSettings: (changes: Partial<AppSettings>) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

/** Seeds credential defaults from Vite env only for local dev convenience. */
function envDefaults(): Partial<AppSettings> {
  const tmdb = import.meta.env.VITE_TMDB_API_KEY as string | undefined;
  const rawg = import.meta.env.VITE_RAWG_API_KEY as string | undefined;
  return {
    ...(tmdb ? { tmdbApiKey: tmdb } : {}),
    ...(rawg ? { rawgApiKey: rawg } : {}),
  };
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
    const theme = settings.theme === 'light' ? 'light' : 'dark';
    const accent = accentForTheme(theme, settings);
    const lang = bcp47(settings.locale);
    const density = settings.density === 'compact' ? 'compact' : 'comfortable';
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.accent = accent;
    document.documentElement.dataset.density = density;
    document.documentElement.lang = lang;
    document.documentElement.style.colorScheme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'light' ? '#eef2f7' : '#070b14');
  }, [settings]);

  const updateSettings = useCallback(
    async (changes: Partial<AppSettings>) => {
      const next = { ...settings, ...changes, id: 'app' as const };
      setSettings(next);
      await libraryRepository.saveSettings(next);
    },
    [settings],
  );

  const registry = useMemo(
    () =>
      new ProviderRegistry({
        tmdbApiKey: settings.tmdbApiKey,
        rawgApiKey: settings.rawgApiKey,
        gameLengthProxyUrl: settings.gameLengthProxyUrl,
        watchProviderRegion: settings.watchProviderRegion,
      }),
    [
      settings.tmdbApiKey,
      settings.rawgApiKey,
      settings.gameLengthProxyUrl,
      settings.watchProviderRegion,
    ],
  );

  const value = useMemo(
    () => ({ settings, loading, registry, updateSettings }),
    [settings, loading, registry, updateSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within a SettingsProvider');
  return ctx;
}
