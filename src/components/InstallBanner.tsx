import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/useI18n';

const DISMISS_KEY = 'backlogd-install-dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const ios =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in navigator &&
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
  return ios && !standalone;
}

/** Quiet install hint: sidebar/content chip, never a blocking overlay. */
export function InstallBanner() {
  const { t } = useI18n();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      /* ignore */
    }
    if (window.matchMedia('(display-mode: standalone)').matches) return;

    setIos(isIosSafari());
    setHidden(false);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      setHidden(false);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (hidden || (!deferred && !ios)) return null;

  const dismiss = () => {
    setHidden(true);
    setDeferred(null);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    dismiss();
  };

  return (
    <div className="install-banner" role="status">
      <p>
        {t('installHint')}
        {ios ? ` ${t('installIos')}` : ''}
      </p>
      <div className="install-banner-actions">
        {deferred ? (
          <button type="button" className="btn sm" onClick={() => void install()}>
            {t('installAction')}
          </button>
        ) : null}
        <button type="button" className="btn ghost sm" onClick={dismiss}>
          {t('installDismiss')}
        </button>
      </div>
    </div>
  );
}
