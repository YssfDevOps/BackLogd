import { useRef, useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { useManualRefresh } from '../hooks/useRefresh';
import { libraryRepository } from '../db/repository';
import { SCHEMA_VERSION } from '../db/database';
import { applyImport, buildBackup, parseBackup, type ImportMode } from '../utils/backup';
import { ACCENT_OPTIONS, accentForTheme } from '../domain/accent';
import {
  findCrossTypeDuplicateGroups,
  findDuplicateGroups,
  preferKeep,
} from '../domain/duplicates';
import { displayPosterUrl } from '../domain/covers';
import type { AccentId, LocaleId } from '../domain/types';
import { MEDIA_LABELS } from '../domain/media';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';

const ACCENT_LABEL: Record<AccentId, MessageKey> = {
  sky: 'accentSky',
  teal: 'accentTeal',
  indigo: 'accentIndigo',
  violet: 'accentViolet',
  cyan: 'accentCyan',
};

export function SettingsPage() {
  const { settings, updateSettings } = useSettings();
  const { t } = useI18n();
  const items = useAllItems();
  const { mergeDuplicates } = useLibraryActions();
  const { run: runRefresh, running: refreshing, result: refreshResult } = useManualRefresh();
  const duplicateGroups = findDuplicateGroups(items ?? []);
  const crossTypeGroups = findCrossTypeDuplicateGroups(items ?? []);
  const [tmdb, setTmdb] = useState(settings.tmdbApiKey ?? '');
  const [rawg, setRawg] = useState(settings.rawgApiKey ?? '');
  const [proxy, setProxy] = useState(settings.gameLengthProxyUrl ?? '');
  const [ttl, setTtl] = useState(settings.refreshTtlHours);
  const [region, setRegion] = useState(settings.watchProviderRegion ?? '');
  const [savedFlash, setSavedFlash] = useState('');
  const [importFlash, setImportFlash] = useState<{ kind: string; msg: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const saveKeys = async () => {
    await updateSettings({
      tmdbApiKey: tmdb.trim() || undefined,
      rawgApiKey: rawg.trim() || undefined,
      gameLengthProxyUrl: proxy.trim() || undefined,
      refreshTtlHours: Number(ttl) || 24,
      watchProviderRegion: region.trim().toUpperCase() || undefined,
    });
    setSavedFlash(t('savedLocally'));
    setTimeout(() => setSavedFlash(''), 2500);
  };

  const exportData = async () => {
    const items = await libraryRepository.all();
    const backup = buildBackup(items, settings);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backlogd-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = async (mode: ImportMode, file: File) => {
    const text = await file.text();
    const result = parseBackup(text);
    if (!result.ok || !result.data) {
      setImportFlash({ kind: 'error', msg: result.error ?? t('invalidBackup') });
      return;
    }
    const existing = await libraryRepository.all();
    const merged = applyImport(existing, result.data.items, mode);
    await libraryRepository.clearAll();
    for (const item of merged) await libraryRepository.add(item);
    setImportFlash({
      kind: 'success',
      msg: t('importedItems', {
        n: result.data.items.length,
        mode: mode === 'merge' ? t('importMerge') : t('importReplace'),
        total: merged.length,
      }),
    });
  };

  const onFile = (mode: ImportMode) => {
    const input = fileRef.current;
    if (!input) return;
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) importData(mode, file);
      input.value = '';
    };
    input.click();
  };

  const clearData = async () => {
    await libraryRepository.clearAll();
    setConfirmClear(false);
    setImportFlash({ kind: 'success', msg: t('clearedAll') });
  };

  const theme = settings.theme === 'light' ? 'light' : 'dark';
  const activeAccent = accentForTheme(theme, settings);

  return (
    <div style={{ maxWidth: 720 }}>
      <div className="page-header">
        <div>
          <div className="page-title">{t('settingsTitle')}</div>
          <div className="page-subtitle">{t('settingsSubtitle')}</div>
        </div>
      </div>

      <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }} />

      <div className="section">
        <div className="section-head">
          <h2>{t('appearance')}</h2>
        </div>
        <p className="hint" style={{ marginTop: 0 }}>
          {t('appearanceHint')}
        </p>
        <div className="theme-toggle" role="group" aria-label={t('themeGroup')}>
          <button
            type="button"
            className={settings.theme !== 'light' ? 'active' : ''}
            aria-pressed={settings.theme !== 'light'}
            onClick={() => void updateSettings({ theme: 'dark' })}
          >
            {t('themeDark')}
          </button>
          <button
            type="button"
            className={settings.theme === 'light' ? 'active' : ''}
            aria-pressed={settings.theme === 'light'}
            onClick={() => void updateSettings({ theme: 'light' })}
          >
            {t('themeLight')}
          </button>
        </div>
        <div className="field" style={{ marginTop: 18 }}>
          <span className="metric-label">{t('language')}</span>
          <div className="theme-toggle locale-toggle" role="group" aria-label={t('language')}>
            {(
              [
                ['system', t('languageSystem')],
                ['en', t('languageEn')],
                ['es', t('languageEs')],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={(settings.locale ?? 'system') === id ? 'active' : ''}
                aria-pressed={(settings.locale ?? 'system') === id}
                onClick={() => void updateSettings({ locale: id as LocaleId })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="metric-label">{t('accent')}</span>
          <div className="accent-swatches" role="radiogroup" aria-label={t('accent')}>
            {ACCENT_OPTIONS.map((option) => {
              const active = activeAccent === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`accent-chip accent-${option.id} ${active ? 'active' : ''}`}
                  onClick={() =>
                    void updateSettings(
                      theme === 'light'
                        ? { accent: option.id as AccentId, accentLight: option.id as AccentId }
                        : { accent: option.id as AccentId, accentDark: option.id as AccentId },
                    )
                  }
                >
                  <span className="accent-chip-dot" aria-hidden />
                  <span>{t(ACCENT_LABEL[option.id])}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="field">
          <span className="metric-label">{t('density')}</span>
          <div className="theme-toggle locale-toggle" role="group" aria-label={t('density')}>
            <button
              type="button"
              className={(settings.density ?? 'comfortable') !== 'compact' ? 'active' : ''}
              aria-pressed={(settings.density ?? 'comfortable') !== 'compact'}
              onClick={() => void updateSettings({ density: 'comfortable' })}
            >
              {t('densityComfortable')}
            </button>
            <button
              type="button"
              className={settings.density === 'compact' ? 'active' : ''}
              aria-pressed={settings.density === 'compact'}
              onClick={() => void updateSettings({ density: 'compact' })}
            >
              {t('densityCompact')}
            </button>
          </div>
          <span className="hint">{t('densityHint')}</span>
        </div>
        <button
          type="button"
          className={`setting-switch ${settings.hideSpecials !== false ? 'on' : ''}`}
          role="switch"
          aria-checked={settings.hideSpecials !== false}
          onClick={() => void updateSettings({ hideSpecials: !(settings.hideSpecials !== false) })}
        >
          <span>
            <span className="setting-switch-title">{t('hideSpecials')}</span>
            <span className="hint">{t('hideSpecialsHint')}</span>
          </span>
          <span className="switch-track" aria-hidden>
            <span className="switch-thumb" />
          </span>
        </button>
      </div>

      <div className="section">
        <div className="section-head">
          <h2>{t('providerKeys')}</h2>
        </div>
        <div className="notice">{t('providerKeysHint')}</div>
        <div className="field">
          <label htmlFor="tmdb">{t('tmdbKey')}</label>
          <input
            id="tmdb"
            type="password"
            value={tmdb}
            onChange={(e) => setTmdb(e.target.value)}
            placeholder={t('pasteTmdb')}
            autoComplete="off"
          />
          <span className="hint">{t('getTmdbKey')}</span>
        </div>
        <div className="field">
          <label htmlFor="rawg">{t('rawgKey')}</label>
          <input
            id="rawg"
            type="password"
            value={rawg}
            onChange={(e) => setRawg(e.target.value)}
            placeholder={t('pasteRawg')}
            autoComplete="off"
          />
          <span className="hint">{t('getRawgKey')}</span>
        </div>
        <div className="field">
          <label htmlFor="proxy">{t('proxyUrl')}</label>
          <input
            id="proxy"
            value={proxy}
            onChange={(e) => setProxy(e.target.value)}
            placeholder="/api/igdb/time-to-beat"
          />
          <span className="hint">{t('proxyHint')}</span>
        </div>
        <div className="field">
          <label htmlFor="region">{t('watchRegion')}</label>
          <input
            id="region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            placeholder="US"
            maxLength={2}
          />
          <span className="hint">{t('regionHint')}</span>
        </div>
        <div className="field">
          <label htmlFor="ttl">{t('refreshHours')}</label>
          <input
            id="ttl"
            type="number"
            min={1}
            value={ttl}
            onChange={(e) => setTtl(Number(e.target.value))}
          />
        </div>
        <button type="button" className="btn primary" onClick={saveKeys}>
          {t('saveSettings')}
        </button>
        {savedFlash && (
          <span style={{ marginLeft: 12, color: 'var(--success)', fontSize: 13 }}>
            {savedFlash}
          </span>
        )}
      </div>

      <div className="section">
        <div className="section-head">
          <h2>{t('refreshSection')}</h2>
        </div>
        <div className="notice">{t('refreshHint')}</div>
        <button type="button" className="btn" onClick={runRefresh} disabled={refreshing}>
          {refreshing ? t('refreshing') : t('refreshNow')}
        </button>
        {refreshResult && (
          <div className="notice success" style={{ marginTop: 12 }}>
            {t('refreshedItems', {
              refreshed: refreshResult.refreshed,
              attempted: refreshResult.attempted,
            })}
            {refreshResult.events.length > 0
              ? ` ${t('updatesFound', { n: refreshResult.events.length })}`
              : ''}
            {refreshResult.errors > 0 ? ` ${t('couldNotReach', { n: refreshResult.errors })}` : ''}
          </div>
        )}
      </div>

      <div className="section">
        <div className="section-head">
          <h2>{t('duplicates')}</h2>
        </div>
        <p className="hint" style={{ marginTop: 0 }}>
          {t('duplicatesHint')}
        </p>
        {duplicateGroups.length === 0 ? (
          <div className="notice">{t('noDuplicates')}</div>
        ) : (
          duplicateGroups.map((group) => {
            const keep = group.items.reduce((a, b) => preferKeep(a, b));
            return (
              <div key={group.key} className="dup-group">
                {group.items.map((item) => (
                  <div key={item.localId} className="dup-row">
                    <div
                      className="thumb"
                      style={
                        displayPosterUrl(item.metadata)
                          ? { backgroundImage: `url(${displayPosterUrl(item.metadata)})` }
                          : undefined
                      }
                    />
                    <div>
                      <strong>{item.metadata.title}</strong>
                      <div className="hint">
                        {item.provider} · {item.trackingState}
                      </div>
                    </div>
                    {item.localId !== keep.localId ? (
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => void mergeDuplicates(keep, item)}
                      >
                        {t('merge')}
                      </button>
                    ) : (
                      <span className="chip">{t('keep')}</span>
                    )}
                  </div>
                ))}
              </div>
            );
          })
        )}
      </div>

      <div className="section">
        <div className="section-head">
          <h2>{t('crossTypeDupes')}</h2>
        </div>
        <p className="hint" style={{ marginTop: 0 }}>
          {t('crossTypeDupesHint')}
        </p>
        {crossTypeGroups.length === 0 ? (
          <div className="notice">{t('noCrossTypeDupes')}</div>
        ) : (
          crossTypeGroups.map((group) => (
            <div key={group.key} className="dup-group">
              {group.items.map((item) => (
                <div key={item.localId} className="dup-row">
                  <div
                    className="thumb"
                    style={
                      displayPosterUrl(item.metadata)
                        ? { backgroundImage: `url(${displayPosterUrl(item.metadata)})` }
                        : undefined
                    }
                  />
                  <div>
                    <strong>{item.metadata.title}</strong>
                    <div className="hint">
                      {MEDIA_LABELS[item.mediaType]} · {item.trackingState}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      <div className="section">
        <div className="section-head">
          <h2>{t('backup')}</h2>
        </div>
        {importFlash && <div className={`notice ${importFlash.kind}`}>{importFlash.msg}</div>}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={exportData}>
            {t('exportLibrary')}
          </button>
          <button type="button" className="btn" onClick={() => onFile('merge')}>
            ⭱ {t('importMerge')}
          </button>
          <button type="button" className="btn" onClick={() => onFile('replace')}>
            ⭱ {t('importReplace')}
          </button>
        </div>
        <div className="divider" />
        {!confirmClear ? (
          <button type="button" className="btn danger" onClick={() => setConfirmClear(true)}>
            {t('clearData')}
          </button>
        ) : (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ color: 'var(--text-2)', fontSize: 13 }}>{t('clearConfirm')}</span>
            <button type="button" className="btn danger" onClick={clearData}>
              {t('clearYes')}
            </button>
            <button type="button" className="btn ghost" onClick={() => setConfirmClear(false)}>
              {t('cancel')}
            </button>
          </div>
        )}
      </div>

      <div className="section">
        <div className="section-head">
          <h2>{t('about')}</h2>
        </div>
        <div className="notice">
          <p style={{ marginTop: 0 }}>{t('aboutBody', { n: SCHEMA_VERSION })}</p>
          <p>{t('aboutCredits')}</p>
          <p style={{ marginBottom: 0 }}>{t('aboutPrivacy')}</p>
        </div>
      </div>
    </div>
  );
}
