import { useCallback } from 'react';
import { useSettings } from '../context/SettingsContext';
import { t, bcp47, type MessageKey, type MessageVars } from './messages';

export function useI18n() {
  const { settings } = useSettings();
  const translate = useCallback(
    (key: MessageKey, vars?: MessageVars) => t(settings.locale, key, vars),
    [settings.locale],
  );
  return {
    locale: settings.locale,
    lang: bcp47(settings.locale),
    t: translate,
  };
}
