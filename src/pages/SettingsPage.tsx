import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Ambient } from '../components/Ambient';
import { Dialog } from '../components/Dialog';
import { Segmented } from '../components/Segmented';
import { Select } from '../components/Select';
import { SettingRow as Row } from '../components/SettingRow';
import { SyncSection } from '../components/SyncSection';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { libraryRepository } from '../db/repository';
import { findDuplicateGroups, mergeLibraryItems, preferKeep } from '../domain/duplicates';
import type { LocaleId, ThemeId } from '../domain/types';
import { useAllItems } from '../hooks/useLibrary';
import { useManualRefresh } from '../hooks/useRefresh';
import { useSyncLink } from '../hooks/useSync';
import { useI18n } from '../i18n/useI18n';
import {
  applyImport,
  buildBackup,
  parseBackup,
  type BackupFile,
  type ImportMode,
} from '../utils/backup';
import { todayIsoDate } from '../utils/time';

const REGIONS = [
  ...['AR', 'AT', 'AU', 'BE', 'BR', 'CA', 'CH', 'CL', 'CO', 'DE', 'DK', 'EC', 'ES', 'FI', 'FR'],
  ...['GB', 'IE', 'IT', 'JP', 'MA', 'MX', 'NL', 'NO', 'PE', 'PL', 'PT', 'SE', 'US', 'UY', 'VE'],
];

export function SettingsPage() {
  const { settings, updateSettings, tmdb } = useSettings();
  const f = useI18n();
  const { t, lang } = f;
  const toast = useToast();
  const items = useAllItems() ?? [];
  const { run, running } = useManualRefresh();
  const fileRef = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<BackupFile>();
  const [erasing, setErasing] = useState(false);

  const link = useSyncLink();

  const duplicates = findDuplicateGroups(items);
  const lastUpdate = items
    .map((i) => i.lastProviderRefreshAt ?? '')
    .sort()
    .at(-1);

  const regions = useMemo(() => {
    const names = new Intl.DisplayNames([lang], { type: 'region' });
    return REGIONS.map((value) => ({ value, label: names.of(value) ?? value })).sort((a, b) =>
      a.label.localeCompare(b.label, lang),
    );
  }, [lang]);

  const updateAll = async () => {
    try {
      const result = await run();
      toast(
        result.errors > 0
          ? t('updatePartial', { n: result.refreshed, total: result.attempted })
          : t('updateDone', { n: result.refreshed }),
      );
    } catch (err) {
      toast(t('updateFailed', { reason: err instanceof Error ? err.message : '' }));
    }
  };

  const save = () => {
    const blob = new Blob([JSON.stringify(buildBackup(items, settings), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backlogd-backup-${todayIsoDate()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const result = parseBackup(await file.text());
    if (!result.ok || !result.data) {
      toast(t('importInvalid'));
      return;
    }
    if (items.length === 0) await restore(result.data, 'replace');
    else setIncoming(result.data);
  };

  const restore = async (backup: BackupFile, mode: ImportMode) => {
    const next = applyImport(items, backup.items, mode);
    const before = items;
    setIncoming(undefined);
    await libraryRepository.replaceAll(next);
    toast(
      t('imported', { n: next.length }),
      before.length > 0
        ? { label: t('undo'), run: () => void libraryRepository.replaceAll(before) }
        : undefined,
    );
  };

  const mergeAll = async () => {
    const before = items;
    for (const group of duplicates) {
      const keep = group.items.reduce(preferKeep);
      const rest = group.items.filter((i) => i.localId !== keep.localId);
      await libraryRepository.restore(rest.reduce(mergeLibraryItems, keep));
      for (const item of rest) await libraryRepository.remove(item.localId);
    }
    toast(t('merged'), {
      label: t('undo'),
      run: () => void libraryRepository.replaceAll(before),
    });
  };

  const erase = async () => {
    const before = items;
    setErasing(false);
    // Erasing is about this device: without the connection it cannot reach the others.
    await libraryRepository.clearSync();
    await libraryRepository.clearAll();
    await libraryRepository.clearUpdates();
    toast(t('erased'), {
      label: t('undo'),
      run: () =>
        void libraryRepository
          .replaceAll(before)
          .then(() => (link ? libraryRepository.saveSync(link) : undefined)),
    });
  };

  return (
    <div className="page settings">
      <Ambient src={items[0]?.metadata.backdropUrl} />
      <h1>{t('navSettings')}</h1>

      <section>
        <h2>{t('appearance')}</h2>
        <ul className="setting-group">
          <Row label={t('theme')}>
            <Segmented<ThemeId>
              label={t('theme')}
              value={settings.theme}
              onChange={(theme) => void updateSettings({ theme })}
              options={[
                { value: 'system', label: t('themeSystem') },
                { value: 'light', label: t('themeLight') },
                { value: 'dark', label: t('themeDark') },
              ]}
            />
          </Row>
          <Row label={t('language')}>
            <Select<LocaleId>
              ariaLabel={t('language')}
              value={settings.locale ?? 'system'}
              onChange={(locale) => void updateSettings({ locale })}
              options={[
                { value: 'system', label: t('languageSystem') },
                { value: 'es', label: 'Español' },
                { value: 'en', label: 'English' },
              ]}
            />
          </Row>
        </ul>
      </section>

      <section>
        <h2>{t('source')}</h2>
        <ul className="setting-group">
          <KeyRow />
          <Row label={t('region')} hint={t('regionHint')}>
            <Select
              ariaLabel={t('region')}
              value={settings.watchProviderRegion ?? ''}
              onChange={(region) =>
                void updateSettings({ watchProviderRegion: region || undefined })
              }
              options={[{ value: '', label: t('regionAuto') }, ...regions]}
            />
          </Row>
          <Row
            label={t('updateLibrary')}
            hint={[
              t('updateLibraryHint'),
              lastUpdate && t('updateLibraryLast', { when: f.inlineDate(lastUpdate) }),
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <button
              type="button"
              className="button"
              disabled={running || !tmdb.isConfigured() || items.length === 0}
              onClick={() => void updateAll()}
            >
              {t(running ? 'updating' : 'updateNow')}
            </button>
          </Row>
        </ul>
      </section>

      <SyncSection onVersion={setIncoming} />

      <section>
        <h2>{t('yourData')}</h2>
        <ul className="setting-group">
          <Row label={t('exportCopy')} hint={t('exportHint', { n: items.length })}>
            <button type="button" className="button" disabled={items.length === 0} onClick={save}>
              {t('exportAction')}
            </button>
          </Row>
          <Row label={t('importCopy')} hint={t('importHint')}>
            <button type="button" className="button" onClick={() => fileRef.current?.click()}>
              {t('importAction')}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                void readFile(file);
                // Lets the same file be picked twice in a row.
                e.target.value = '';
              }}
            />
          </Row>
          {duplicates.length > 0 ? (
            <Row
              label={t('duplicates')}
              hint={
                <>
                  {t('duplicatesHint')}{' '}
                  {duplicates.map((g) => g.items[0].metadata.title).join(', ')}.
                </>
              }
            >
              <button type="button" className="button" onClick={() => void mergeAll()}>
                {t('merge')}
              </button>
            </Row>
          ) : null}
          {items.length > 0 ? (
            <Row label={t('eraseAll')} hint={t('eraseHint')}>
              <button type="button" className="button danger" onClick={() => setErasing(true)}>
                {t('eraseAction')}
              </button>
            </Row>
          ) : null}
        </ul>
        <p className="setting-note">{t(link ? 'yourDataSynced' : 'yourDataHint')}</p>
      </section>

      <p className="setting-note">{t('credits')}</p>

      <Dialog
        open={Boolean(incoming)}
        onClose={() => setIncoming(undefined)}
        title={t('importTitle')}
        actions={
          <>
            <button
              type="button"
              className="button danger"
              onClick={() => incoming && void restore(incoming, 'replace')}
            >
              {t('importReplace')}
            </button>
            <button
              type="button"
              className="button primary"
              onClick={() => incoming && void restore(incoming, 'merge')}
            >
              {t('importMerge')}
            </button>
          </>
        }
      >
        <p>
          {incoming
            ? t('importSummary', {
                date: f.inlineDate(incoming.exportedAt ?? todayIsoDate()),
                n: incoming.items.length,
                current: items.length,
              })
            : null}
        </p>
      </Dialog>

      <Dialog
        open={erasing}
        onClose={() => setErasing(false)}
        title={t('eraseTitle')}
        actions={
          <>
            <button type="button" className="button" onClick={() => setErasing(false)}>
              {t('cancel')}
            </button>
            <button type="button" className="button danger" onClick={() => void erase()}>
              {t('eraseAction')}
            </button>
          </>
        }
      >
        <p>{t(link ? 'eraseBodySynced' : 'eraseBody', { n: items.length })}</p>
      </Dialog>
    </div>
  );
}

type KeyState = 'checking' | 'ok' | 'bad' | 'unknown';

const KEY_TEXT = {
  checking: 'keyChecking',
  ok: 'keyOk',
  bad: 'keyBad',
  unknown: 'keyUnknown',
} as const;

/** The key is only shown while it is being changed; otherwise, whether it works. */
function KeyRow() {
  const { tmdb, loading, updateSettings } = useSettings();
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [state, setState] = useState<KeyState>('checking');
  const configured = tmdb.isConfigured();

  useEffect(() => {
    if (!configured) return undefined;
    let active = true;
    setState('checking');
    tmdb
      .checkKey()
      .then((ok) => active && setState(ok ? 'ok' : 'bad'))
      .catch(() => active && setState('unknown'));
    return () => {
      active = false;
    };
  }, [tmdb, configured]);

  if (loading) return null;

  if (configured && !editing) {
    return (
      <Row
        label={t('tmdbKey')}
        hint={
          <span className={`key-state ${state}`} role="status">
            {t(KEY_TEXT[state])}
          </span>
        }
      >
        <button type="button" className="button" onClick={() => setEditing(true)}>
          {t('change')}
        </button>
      </Row>
    );
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const key = String(new FormData(e.currentTarget).get('key') ?? '').trim();
    if (key) void updateSettings({ tmdbApiKey: key });
    setEditing(false);
  };

  return (
    <li className="setting setting-key">
      <div>
        <span className="setting-label">{t('tmdbKey')}</span>
        <span className="setting-hint">{t('tmdbKeyHint')}</span>
      </div>
      <form onSubmit={submit}>
        <input
          name="key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          autoFocus={editing}
          aria-label={t('tmdbKey')}
          placeholder={t('tmdbPlaceholder')}
        />
        {editing ? (
          <button type="button" className="button" onClick={() => setEditing(false)}>
            {t('cancel')}
          </button>
        ) : null}
        <button type="submit" className="button primary">
          {t('save')}
        </button>
      </form>
    </li>
  );
}
