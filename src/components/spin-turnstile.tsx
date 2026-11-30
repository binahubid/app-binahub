'use client';

import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { SpinTurnstileConfig } from '@/lib/spin-client';
import styles from './diagnosis.module.css';

type TurnstileApi = {
  render: (target: HTMLElement, options: {
    sitekey: string;
    action: string;
    cData: string;
    size: 'compact' | 'flexible';
    appearance: 'interaction-only';
    language: 'id';
    'response-field': false;
    callback: (token: string) => void;
    'before-interactive-callback': () => void;
    'expired-callback': () => void;
    'error-callback': () => boolean;
  }) => string;
  remove: (id: string) => void;
};

let scriptLoading: Promise<TurnstileApi> | undefined;

function loadTurnstile() {
  const browser = window as Window & { turnstile?: TurnstileApi };
  if (browser.turnstile) return Promise.resolve(browser.turnstile);
  if (!scriptLoading) {
    scriptLoading = new Promise<TurnstileApi>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      const fail = () => {
        window.clearTimeout(timeout);
        script.remove();
        reject(new Error('Turnstile unavailable'));
      };
      const timeout = window.setTimeout(fail, 10000);
      script.onerror = fail;
      script.onload = () => {
        if (!browser.turnstile) return fail();
        window.clearTimeout(timeout);
        resolve(browser.turnstile);
      };
      document.head.appendChild(script);
    }).catch((error) => {
      scriptLoading = undefined;
      throw error;
    });
  }
  return scriptLoading;
}

const statusCopy = {
  checking: 'Memeriksa keamanan…',
  interaction: 'Selesaikan verifikasi keamanan untuk melanjutkan.',
  verified: 'Verifikasi keamanan selesai.',
  unavailable: 'Verifikasi keamanan belum dapat dimuat.',
};

export function SpinTurnstile({ config, draftId, onToken }: {
  config: SpinTurnstileConfig;
  draftId: string;
  onToken: (token: string) => void;
}) {
  const target = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<keyof typeof statusCopy>('checking');
  const [retry, setRetry] = useState(0);
  const { siteKey, action } = config;

  useEffect(() => {
    let active = true;
    let dispose: (() => void) | undefined;
    function update(next: keyof typeof statusCopy, token = '') {
      if (!active) return;
      setStatus(next);
      onToken(token);
    }

    void loadTurnstile().then((api) => {
      const container = target.current;
      if (!active || !container) return;
      const id = api.render(container, {
        sitekey: siteKey,
        action,
        cData: draftId,
        appearance: 'interaction-only',
        language: 'id',
        size: container.clientWidth < 300 ? 'compact' : 'flexible',
        'response-field': false,
        callback: (token) => update('verified', token),
        'before-interactive-callback': () => update('interaction'),
        'expired-callback': () => update('checking'),
        'error-callback': () => { update('unavailable'); return true; },
      });
      dispose = () => api.remove(id);
    }).catch(() => update('unavailable'));

    return () => {
      active = false;
      dispose?.();
      onToken('');
    };
  }, [action, draftId, onToken, retry, siteKey]);

  return (
    <div className="space-y-1.5">
      <div role="status" className={styles.saveStatus}>
        <p><ShieldCheck size={15} aria-hidden="true" />{statusCopy[status]}</p>
      </div>
      <div ref={target} />
      {status === 'unavailable' && (
        <button type="button" className={styles.textLink} onClick={() => {
          setStatus('checking');
          setRetry((value) => value + 1);
        }}>Coba verifikasi lagi</button>
      )}
    </div>
  );
}
