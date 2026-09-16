import { useCallback } from 'react';
import { useSettings } from '../context/SettingsContext';
import { t, bcp47, type MessageKey } from './messages';

export function useI18n() {
  const { settings } = useSettings();
  const translate = useCallback((key: MessageKey) => t(settings.locale, key), [settings.locale]);
  return {
    locale: settings.locale,
    lang: bcp47(settings.locale),
    t: translate,
  };
}
