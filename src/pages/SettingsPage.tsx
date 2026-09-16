import { useRef, useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { useManualRefresh } from '../hooks/useRefresh';
import { libraryRepository } from '../db/repository';
import { SCHEMA_VERSION } from '../db/database';
import { applyImport, buildBackup, parseBackup, type ImportMode } from '../utils/backup';
import { ACCENT_OPTIONS } from '../domain/accent';
import { findDuplicateGroups, preferKeep } from '../domain/duplicates';
import { displayPosterUrl } from '../domain/covers';
import type { AccentId, LocaleId } from '../domain/types';
import { useI18n } from '../i18n/useI18n';

export function SettingsPage() {
  const { settings, updateSettings } = useSettings();
  const { t } = useI18n();
  const items = useAllItems();
  const { mergeDuplicates } = useLibraryActions();
  const { run: runRefresh, running: refreshing, result: refreshResult } = useManualRefresh();
  const duplicateGroups = findDuplicateGroups(items ?? []);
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
    setSavedFlash('Settings saved locally.');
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
      setImportFlash({ kind: 'error', msg: result.error ?? 'Invalid backup file.' });
      return;
    }
    const existing = await libraryRepository.all();
    const merged = applyImport(existing, result.data.items, mode);
    await libraryRepository.clearAll();
    for (const item of merged) await libraryRepository.add(item);
    setImportFlash({
      kind: 'success',
      msg: `Imported ${result.data.items.length} items (${mode}). Library now has ${merged.length}.`,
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
    setImportFlash({ kind: 'success', msg: 'All local library data cleared.' });
  };

  return (
    <div style={{ maxWidth: 720 }}>
      <div className="page-header">
        <div>
          <div className="page-title">Settings</div>
          <div className="page-subtitle">
            Everything here stays on this device — nothing is sent to a server.
          </div>
        </div>
      </div>

      <input ref={fileRef} type="file" accept="application/json" style={{ display: 'none' }} />

      <div className="section">
        <div className="section-head">
          <h2>{t('appearance')}</h2>
        </div>
        <p className="hint" style={{ marginTop: 0 }}>
          Dark and light are designed as two palettes — not an invert. Your choice is saved on this
          device.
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
              const active = (settings.accent ?? 'sky') === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`accent-chip accent-${option.id} ${active ? 'active' : ''}`}
                  onClick={() => void updateSettings({ accent: option.id as AccentId })}
                >
                  <span className="accent-chip-dot" aria-hidden />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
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
          <h2>Provider API keys</h2>
        </div>
        <div className="notice">
          Keys are stored only in this browser and are never uploaded. TMDB and RAWG are enough for
          search and add. IGDB time-to-beat is optional — skip it and type “My expected hours” on a
          game if you want.
        </div>
        <div className="field">
          <label htmlFor="tmdb">TMDB API key / token (movies & TV)</label>
          <input
            id="tmdb"
            type="password"
            value={tmdb}
            onChange={(e) => setTmdb(e.target.value)}
            placeholder="Paste your TMDB key"
            autoComplete="off"
          />
          <span className="hint">Get one at themoviedb.org → Settings → API.</span>
        </div>
        <div className="field">
          <label htmlFor="rawg">RAWG API key (games)</label>
          <input
            id="rawg"
            type="password"
            value={rawg}
            onChange={(e) => setRawg(e.target.value)}
            placeholder="Paste your RAWG key"
            autoComplete="off"
          />
          <span className="hint">Get one at rawg.io/apidocs.</span>
        </div>
        <div className="field">
          <label htmlFor="proxy">Game-length proxy URL (IGDB time-to-beat)</label>
          <input
            id="proxy"
            value={proxy}
            onChange={(e) => setProxy(e.target.value)}
            placeholder="/api/igdb/time-to-beat"
          />
          <span className="hint">
            Optional. The app works without this. Time-to-beat needs a server-side Twitch/IGDB
            secret (browsers are not allowed to hold it), so it only works with{' '}
            <code>npm start</code> on your PC, or your own tiny proxy. Default:{' '}
            <code>/api/igdb/time-to-beat</code>.
          </span>
        </div>
        <div className="field">
          <label htmlFor="region">Watch-provider region</label>
          <input
            id="region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            placeholder="US"
            maxLength={2}
          />
          <span className="hint">
            Two-letter country code for TMDB “Where to watch” (US, ES, GB…). Leave blank to use this
            browser’s locale. Apple TV, Prime Video, and Max variants are grouped automatically.
          </span>
        </div>
        <div className="field">
          <label htmlFor="ttl">Metadata refresh interval (hours)</label>
          <input
            id="ttl"
            type="number"
            min={1}
            value={ttl}
            onChange={(e) => setTtl(Number(e.target.value))}
          />
        </div>
        <button className="btn primary" onClick={saveKeys}>
          Save settings
        </button>
        {savedFlash && (
          <span style={{ marginLeft: 12, color: 'var(--success)', fontSize: 13 }}>
            {savedFlash}
          </span>
        )}
      </div>

      <div className="section">
        <div className="section-head">
          <h2>Metadata refresh</h2>
        </div>
        <div className="notice">
          Provider-backed items refresh automatically on launch when their data is older than the
          interval above. Refreshes preserve your progress, notes, ratings, and manual overrides.
        </div>
        <button className="btn" onClick={runRefresh} disabled={refreshing}>
          {refreshing ? 'Refreshing…' : '↻ Refresh all metadata now'}
        </button>
        {refreshResult && (
          <div className="notice success" style={{ marginTop: 12 }}>
            Refreshed {refreshResult.refreshed} of {refreshResult.attempted} item(s).
            {refreshResult.events.length > 0 && ` ${refreshResult.events.length} update(s) found.`}
            {refreshResult.errors > 0 && ` ${refreshResult.errors} could not be reached.`}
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
                      <span className="chip">Keep</span>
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
          <h2>Backup & data</h2>
        </div>
        {importFlash && <div className={`notice ${importFlash.kind}`}>{importFlash.msg}</div>}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" onClick={exportData}>
            ⭳ Export library (JSON)
          </button>
          <button className="btn" onClick={() => onFile('merge')}>
            ⭱ Import (merge)
          </button>
          <button className="btn" onClick={() => onFile('replace')}>
            ⭱ Import (replace)
          </button>
        </div>
        <div className="divider" />
        {!confirmClear ? (
          <button className="btn danger" onClick={() => setConfirmClear(true)}>
            Clear all local data
          </button>
        ) : (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ color: 'var(--text-2)', fontSize: 13 }}>
              This permanently deletes your entire local library. Continue?
            </span>
            <button className="btn danger" onClick={clearData}>
              Yes, delete everything
            </button>
            <button className="btn ghost" onClick={() => setConfirmClear(false)}>
              Cancel
            </button>
          </div>
        )}
      </div>

      <div className="section">
        <div className="section-head">
          <h2>About & credits</h2>
        </div>
        <div className="notice">
          <p style={{ marginTop: 0 }}>
            <strong>BackLogd</strong> — a local-first entertainment tracker. Schema version{' '}
            {SCHEMA_VERSION}.
          </p>
          <p>
            This product uses the TMDB API but is not endorsed or certified by TMDB. Game metadata
            is provided by RAWG. Completion-time estimates, when configured, come from IGDB. All
            trademarks belong to their respective owners.
          </p>
          <p style={{ marginBottom: 0 }}>
            Your library never leaves this device unless you export it yourself.
          </p>
        </div>
      </div>
    </div>
  );
}
