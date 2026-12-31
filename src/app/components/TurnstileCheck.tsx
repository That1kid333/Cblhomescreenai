import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_URL } from '../lib/constants';

/**
 * TurnstileCheck: Cloudflare's bot check for the sign-up and sign-in forms.
 *
 * Sign-up waits for the check. Sign-in shows it but never blocks a member. The
 * token goes to Supabase as captchaToken.
 *
 * Tokens last five minutes and work once, so call reset() after every attempt.
 *
 * The Content-Security-Policy must allow challenges.cloudflare.com for scripts
 * and frames in BOTH netlify.toml and netlify/edge-functions/prerender.ts.
 */

// Public by design (it ships in the page). The secret key lives in Cloudflare.
const SITE_KEY = '0x4AAAAAAHLNTVjJv5GkTt7n';
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

// The real key only works on citybucketlist.com and its subdomains, so Netlify
// deploy previews use Cloudflare's published test keys. Add ?botcheck=fail,
// ?botcheck=click or ?botcheck=blocked to a preview address to see each case.
const TEST_KEYS: Record<string, string> = {
  pass: '1x00000000000000000000AA',
  fail: '2x00000000000000000000AB',
  click: '3x00000000000000000000FF',
};

function checkConfig(): { siteKey: string; scriptUrl: string } {
  if (!/^deploy-preview-\d+--.+\.netlify\.app$/.test(window.location.hostname)) {
    return { siteKey: SITE_KEY, scriptUrl: SCRIPT_URL };
  }
  const wanted = new URLSearchParams(window.location.search).get('botcheck') ?? 'pass';
  return {
    siteKey: TEST_KEYS[wanted] ?? TEST_KEYS.pass,
    // Not in the security policy, so the browser refuses it like an ad blocker would.
    scriptUrl: wanted === 'blocked' ? 'https://blocked.invalid/turnstile.js' : SCRIPT_URL,
  };
}

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string | undefined;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
const turnstile = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile;

const LOAD_TIMEOUT_MS = 20000;

let scriptPromise: Promise<TurnstileApi> | null = null;
function loadScript(url: string): Promise<TurnstileApi> {
  const ready = turnstile();
  if (ready) return Promise.resolve(ready);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      window.clearTimeout(timer);
      script.remove();
      scriptPromise = null; // so "Try again" really tries again
      reject(new Error('Turnstile did not load'));
    };
    const timer = window.setTimeout(fail, LOAD_TIMEOUT_MS);
    script.src = url;
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      const api = turnstile();
      if (!api) return fail();
      window.clearTimeout(timer);
      resolve(api);
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

/** One per form: `const check = useBotCheck()`, then `<TurnstileCheck {...check.props} />`. */
export function useBotCheck() {
  const [token, setToken] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const reset = useCallback(() => setRound((n) => n + 1), []);
  return { token, reset, props: { onToken: setToken, round } };
}

type Props = {
  onToken: (token: string | null) => void;
  /** Changing this throws the current token away and runs a fresh check. */
  round: number;
  /** Sign-up waits for the check. Sign-in does not, so a member is never locked out by it. */
  required?: boolean;
};

export function TurnstileCheck({ onToken, round, required = false }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let gone = false;
    let widgetId: string | undefined;
    let timer: number | undefined;
    const { siteKey, scriptUrl } = checkConfig();

    const settle = (token: string | null, didFail: boolean) => {
      window.clearTimeout(timer);
      if (gone) return;
      onToken(token);
      setFailed(didFail);
    };

    onToken(null);
    setFailed(false);

    loadScript(scriptUrl)
      .then((api) => {
        const box = boxRef.current;
        if (gone || !box) return;
        // Covers a widget that loads but never answers. Stopped as soon as it
        // asks the visitor to tick the box, since they may take their time.
        timer = window.setTimeout(() => settle(null, true), LOAD_TIMEOUT_MS);
        widgetId = api.render(box, {
          sitekey: siteKey,
          theme: 'dark',
          // The wide box needs 300px, which the Join pop-up lacks on small phones.
          size: box.clientWidth < 300 ? 'compact' : 'flexible',
          callback: (token: string) => settle(token, false),
          'before-interactive-callback': () => window.clearTimeout(timer),
          'expired-callback': () => settle(null, false),
          'timeout-callback': () => settle(null, false),
          'unsupported-callback': () => settle(null, true),
          'error-callback': () => {
            settle(null, true);
            return true; // handled here, no need for a console error
          },
        });
      })
      .catch(() => settle(null, true));

    return () => {
      gone = true;
      window.clearTimeout(timer);
      if (widgetId) turnstile()?.remove(widgetId);
      onToken(null);
    };
  }, [onToken, round, attempt]);

  return (
    <div style={{ marginBottom: 14 }}>
      <div ref={boxRef} />
      {failed && (
        <div className="alert err" role="alert" style={{ margin: '10px 0 0' }}>
          {required
            ? "We couldn't finish the quick check that keeps bots out, so sign-up is paused on this page. "
            : "The quick check that keeps bots out didn't finish. You can still try signing in. "}
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            style={{ background: 'none', border: 0, padding: 0, color: '#fff', font: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}
          >
            Try again
          </button>
          {required && (
            <>
              {' or '}
              <a href={APP_URL} target="_blank" rel="noopener noreferrer" style={{ color: '#fff', textDecoration: 'underline' }}>
                join in the CBL App
              </a>
            </>
          )}
          .
        </div>
      )}
    </div>
  );
}
