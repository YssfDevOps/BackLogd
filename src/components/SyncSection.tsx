import { useState, type FormEvent } from 'react';
import { useToast } from '../context/ToastContext';
import { libraryRepository, type SyncLink } from '../db/repository';
import { useSyncLink } from '../hooks/useSync';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { SYNC_REPO, SyncError, type RemoteVersion, type SyncProblem } from '../providers/github';
import { connectSync, listVersions, readVersion, syncNow } from '../services/sync';
import type { BackupFile } from '../utils/backup';
import { todayIsoDate } from '../utils/time';
import { Dialog } from './Dialog';
import { SettingRow } from './SettingRow';

const PROBLEM: Record<SyncProblem, MessageKey> = {
  key: 'syncBadKey',
  repo: 'syncNoRepo',
  public: 'syncPublic',
  write: 'syncNoWrite',
  network: 'syncNetwork',
  file: 'syncBadFile',
  conflict: 'syncUnknown',
  unknown: 'syncUnknown',
};
const problemOf = (err: unknown): MessageKey =>
  PROBLEM[err instanceof SyncError ? err.kind : 'unknown'];

const NEW_REPO = `https://github.com/new?name=${SYNC_REPO}&visibility=private`;
const NEW_KEY =
  'https://github.com/settings/personal-access-tokens/new?name=BackLogd&expires_in=none&contents=write';

interface Props {
  /** An earlier version the user picked, to restore like any other copy. */
  onVersion: (copy: BackupFile) => void;
}

/** The same library on every device, kept in a private GitHub repository. */
export function SyncSection({ onVersion }: Props) {
  const { t } = useI18n();
  const link = useSyncLink();
  return (
    <section>
      <h2>{t('sync')}</h2>
      <ul className="setting-group">
        {link === undefined ? null : link ? (
          <Connected link={link} onVersion={onVersion} />
        ) : (
          <Connect />
        )}
      </ul>
      <p className="setting-note">{t(link ? 'syncOnHint' : 'syncKeyStays')}</p>
    </section>
  );
}

function Connect() {
  const { t } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey>();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const token = String(new FormData(e.currentTarget).get('token') ?? '').trim();
    if (!token) return;
    setBusy(true);
    setError(undefined);
    try {
      await connectSync(token);
      toast(t('syncConnected'));
    } catch (err) {
      setError(problemOf(err));
      setBusy(false);
    }
  };

  return (
    <li className="setting setting-key">
      <div>
        <span className="setting-label">{t('syncTitle')}</span>
        <span className="setting-hint">{t('syncHint')}</span>
      </div>
      <ol className="sync-steps">
        <li>
          <a className="text-link" href={NEW_REPO} target="_blank" rel="noreferrer">
            {t('syncStepRepo')}
          </a>
          <span>{t('syncStepRepoHint', { name: SYNC_REPO })}</span>
        </li>
        <li>
          <a className="text-link" href={NEW_KEY} target="_blank" rel="noreferrer">
            {t('syncStepKey')}
          </a>
          <span>{t('syncStepKeyHint', { name: SYNC_REPO })}</span>
        </li>
        <li>
          <strong>{t('syncStepPaste')}</strong>
          <span>{t('syncStepPasteHint')}</span>
        </li>
      </ol>
      <form onSubmit={(e) => void submit(e)}>
        <input
          name="token"
          type="password"
          autoComplete="off"
          spellCheck={false}
          aria-label={t('syncKey')}
          placeholder={t('syncKey')}
          aria-invalid={Boolean(error)}
          onChange={() => setError(undefined)}
        />
        <button type="submit" className="button primary" disabled={busy}>
          {t(busy ? 'syncConnecting' : 'syncConnect')}
        </button>
      </form>
      {error ? (
        <p className="field-error" role="alert">
          {t(error, { name: SYNC_REPO })}
        </p>
      ) : null}
    </li>
  );
}

function Connected({ link, onVersion }: Props & { link: SyncLink }) {
  const f = useI18n();
  const { t } = f;
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [versions, setVersions] = useState<RemoteVersion[]>();

  const attempt = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (err) {
      toast(t(problemOf(err), { name: SYNC_REPO }));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    await libraryRepository.clearSync();
    toast(t('syncDisconnected'), {
      label: t('undo'),
      run: () => void libraryRepository.saveSync(link),
    });
  };

  const when = link.lastSyncAt ? new Date(link.lastSyncAt) : undefined;
  return (
    <>
      <SettingRow
        label={link.repo}
        hint={
          link.problem ? (
            <span className="key-state bad" role="alert">
              {t(PROBLEM[link.problem], { name: SYNC_REPO })}
            </span>
          ) : when ? (
            t('syncLast', {
              date: f.inlineDate(todayIsoDate(when)),
              time: when.toLocaleTimeString(f.lang, { hour: 'numeric', minute: '2-digit' }),
            })
          ) : null
        }
      >
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() =>
            void attempt(async () => {
              await syncNow();
              toast(t('syncDone'));
            })
          }
        >
          {t(busy ? 'syncing' : 'syncNow')}
        </button>
      </SettingRow>
      <SettingRow label={t('versions')} hint={t('versionsHint')}>
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => void attempt(async () => setVersions(await listVersions()))}
        >
          {t('versionsSee')}
        </button>
      </SettingRow>
      <SettingRow label={t('syncStop')} hint={t('syncStopHint')}>
        <button type="button" className="button" onClick={() => void disconnect()}>
          {t('syncStopAction')}
        </button>
      </SettingRow>
      <Dialog
        open={Boolean(versions)}
        onClose={() => setVersions(undefined)}
        title={t('versions')}
        actions={
          <button type="button" className="button" onClick={() => setVersions(undefined)}>
            {t('cancel')}
          </button>
        }
      >
        <p>{t('versionsPick')}</p>
        <ul className="versions">
          {versions?.map((version) => (
            <li key={version.ref}>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void attempt(async () => {
                    const copy = await readVersion(version.ref);
                    setVersions(undefined);
                    onVersion(copy);
                  })
                }
              >
                <span>{f.longDate(todayIsoDate(new Date(version.at)))}</span>
                {version.titles ? (
                  <span className="muted">
                    {f.count(version.titles, 'titlesOne', 'titlesMany')}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
