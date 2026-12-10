import { useMemo } from 'react';
import { useSettings } from '../context/SettingsContext';
import { createFormat } from './format';

/** Translations plus every date, duration and status label, in one language. */
export function useI18n() {
  const { settings } = useSettings();
  return useMemo(() => createFormat(settings.locale), [settings.locale]);
}
