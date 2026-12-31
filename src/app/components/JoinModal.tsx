import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { APP_URL } from '../lib/constants';
import { signUpMember, authClient, lookupReferrerByCode } from '../lib/supabase/authClient';
import { useAuth, firstNameOf } from '../lib/auth';
import { captureRefFromUrl } from '../lib/referral';
import { trackEvent } from '../lib/analytics';
import { TurnstileCheck, useBotCheck } from './TurnstileCheck';

/**
 * JoinModal — real member sign-up, right on the site.
 *
 * Creates the SAME kind of account as app.citybucketlist.com's own rider
 * signup (see authClient.ts's signUpMember, which mirrors that app's
 * MembershipForm.tsx exactly): a real Supabase Auth user with a password,
 * plus its `riders` row — so members can sign into the app, the directory,
 * and everywhere else with that password, and get the real welcome email
 * (send-rider-welcome edge function) instead of a marketing note.
 *
 * Scoped under .cbl-join (per-component <style> injection, like every page).
 * Mount as a direct child of a page's <main> — position:fixed breaks inside
 * ancestors with filter/transform (e.g. Home's slide-fade hero copy).
 */

const GOLD = '#C99742';
const DISPLAY = "'myriad-pro', 'Source Sans 3', sans-serif";
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const ITALIC = "'Playfair Display', serif";

const JOIN_CSS = `
.cbl-join { position:fixed; inset:0; z-index:1000; display:grid; place-items:center; padding:16px; font-family:${DISPLAY}; -webkit-font-smoothing:antialiased; }
.cbl-join *,.cbl-join *::before,.cbl-join *::after { box-sizing:border-box; }
.cbl-join .backdrop { position:absolute; inset:0; background:rgba(0,0,0,.7); backdrop-filter:blur(2px); }
.cbl-join .panel {
  position:relative; width:min(440px,100%); max-height:calc(100dvh - 32px); overflow-y:auto;
  background:#141414; border:1px solid rgba(201,151,66,.45); border-radius:18px 0 18px 0;
  box-shadow:0 18px 44px rgba(0,0,0,.55); padding:28px;
  animation:cbl-join-pop .26s cubic-bezier(.2,.9,.3,1.25) both;
}
@keyframes cbl-join-pop { 0% { opacity:0; transform:translateY(8px) scale(.96); } 100% { opacity:1; transform:translateY(0) scale(1); } }
@media (prefers-reduced-motion: reduce) { .cbl-join .panel { animation:none; } }

.cbl-join .close {
  position:absolute; top:12px; right:12px; background:transparent; border:0;
  color:#888; cursor:pointer; font-size:15px; line-height:1; padding:6px 8px;
}
.cbl-join .close:hover { color:#fff; }

.cbl-join .eyebrow { font-family:${MONO}; font-size:11px; letter-spacing:.18em; text-transform:uppercase; color:${GOLD}; margin-bottom:8px; }
.cbl-join h2 { font-family:${DISPLAY}; font-weight:900; font-size:30px; line-height:.96; letter-spacing:-.01em; text-transform:uppercase; color:#fff; margin:0 0 8px; }
.cbl-join h2 .it { font-family:${ITALIC}; font-style:italic; font-weight:600; color:${GOLD}; text-transform:none; }
.cbl-join .sub { font-size:14px; line-height:1.5; color:#B8B8B8; margin:0 0 20px; }

.cbl-join label { display:block; font-family:${MONO}; font-size:11px; letter-spacing:.16em; text-transform:uppercase; color:#8f8f8f; margin:0 0 7px 2px; }
.cbl-join label .req { color:${GOLD}; }
.cbl-join .field { margin-bottom:14px; }
.cbl-join .field input {
  width:100%; background:#0A0A0A; color:#fff; font-size:15px; font-family:inherit;
  border:1px solid rgba(255,255,255,.12); border-radius:12px; padding:12px 14px;
  transition:border-color .2s, box-shadow .2s, background .2s;
}
.cbl-join .field input::placeholder { color:#6a6a6a; }
.cbl-join .field input:focus { outline:none; border-color:${GOLD}; background:rgba(201,151,66,.05); box-shadow:0 0 0 4px rgba(201,151,66,.16); }

.cbl-join .sms-consent { display:flex; align-items:flex-start; gap:10px; margin:2px 2px 16px; }
.cbl-join .sms-consent input { accent-color:${GOLD}; width:17px; height:17px; margin-top:1px; flex-shrink:0; cursor:pointer; }
.cbl-join .sms-consent label { font-family:inherit; font-size:12.5px; line-height:1.5; color:#9a9a9a; text-transform:none; letter-spacing:0; margin:0; cursor:pointer; }

.cbl-join .submit {
  width:100%; border:0; cursor:pointer; border-radius:999px; padding:14px 36px;
  background:${GOLD}; color:#000; font-family:${DISPLAY}; font-weight:900;
  font-size:14px; letter-spacing:.14em; text-transform:uppercase; transition:background .2s;
}
.cbl-join .submit:hover { background:#DDB15F; }
.cbl-join .submit:disabled { background:#555; cursor:not-allowed; }

.cbl-join .alert { border-radius:12px; padding:11px 14px; font-size:13.5px; line-height:1.45; margin-bottom:14px; }
.cbl-join .alert.err { background:rgba(220,60,60,.12); border:1px solid rgba(220,60,60,.4); color:#f0b3b3; }

.cbl-join .note { font-size:12px; line-height:1.55; color:#8a8a8a; margin:12px 2px 0; }
.cbl-join .note a { color:${GOLD}; text-decoration:none; white-space:nowrap; }
.cbl-join .note a:hover { text-decoration:underline; }

.cbl-join .switch {
  display:flex; align-items:center; gap:14px; margin:18px 0 14px;
  color:${GOLD}; font-size:13px; font-weight:900; letter-spacing:.1em; text-transform:uppercase;
}
.cbl-join .switch::before, .cbl-join .switch::after { content:''; flex:1; height:1px; background:rgba(201,151,66,.4); }
.cbl-join .alt {
  display:flex; align-items:center; justify-content:center; gap:10px; width:100%;
  border:0; border-radius:999px; padding:14px 32px;
  background:${GOLD}; color:#000; font-family:${DISPLAY}; font-weight:900; font-size:13.5px;
  letter-spacing:.14em; text-transform:uppercase; text-decoration:none;
  transition:background .2s;
}
.cbl-join .alt:hover { background:#DDB15F; }
.cbl-join .alt-cap { text-align:center; font-family:${MONO}; font-size:11px; letter-spacing:.06em; color:#6f6f6f; margin:8px 0 0; }

.cbl-join .success { text-align:center; padding:10px 0 4px; }
.cbl-join .success .mark { width:52px; height:52px; margin:0 auto 14px; border-radius:50%; border:2px solid ${GOLD}; display:grid; place-items:center; color:${GOLD}; font-size:24px; }
.cbl-join .success h3 { font-family:${DISPLAY}; font-weight:900; font-size:28px; text-transform:uppercase; color:#fff; margin:0 0 8px; }
.cbl-join .success h3 .g { color:${GOLD}; }
.cbl-join .success p { font-size:14px; line-height:1.55; color:#B8B8B8; margin:0 0 18px; }

.cbl-join .hp { position:absolute; left:-9999px; top:-9999px; }

@media (max-width:480px) {
  .cbl-join .panel { padding:24px 20px; }
  .cbl-join h2 { font-size:26px; }
}
`;

type JoinModalProps = {
  open: boolean;
  onClose: () => void;
  /** Tags the lead email with which CTA converted (e.g. "home-hero"). */
  source?: string;
};

export function JoinModal({ open, onClose, source = 'site' }: JoinModalProps) {
  const { session, profile, signIn } = useAuth();
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [smsConsent, setSmsConsent] = useState(false);
  const [company, setCompany] = useState(''); // honeypot
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const [siEmail, setSiEmail] = useState('');
  const [siPassword, setSiPassword] = useState('');
  const [siStatus, setSiStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [siError, setSiError] = useState('');

  const joinCheck = useBotCheck();
  const signInCheck = useBotCheck();

  const [referrer, setReferrer] = useState<{ name: string; photo: string | null; type: 'driver' | 'rider' } | null>(null);

  // Wraps the dialog panel. Read by the Tab handler below to cycle focus inside
  // the modal, and attached via ref= on .panel. Dropped by cae9785 while its
  // three uses stayed, which crashed the whole page the moment "Join Now" opened
  // the modal — a ReferenceError during render escapes to the router's error
  // boundary rather than failing quietly.
  const panelRef = useRef<HTMLDivElement>(null);
  // Same story: used to autofocus the first input when the modal opens, and
  // attached on both the signup and signin first fields.
  const firstFieldRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const refCode = captureRefFromUrl();
    if (!refCode) return;

    let cancelled = false;
    async function loadReferrer() {
      const row = await lookupReferrerByCode(refCode);
      if (cancelled || !row) return;
      if (row.referrer_type === 'driver' && row.driver_id != null) {
        setReferrer({ name: row.display_name || 'Driver', photo: row.photo, type: 'driver' });
      } else if (row.referrer_type === 'rider' && row.rider_id) {
        setReferrer({ name: row.display_name || 'Fellow Rider', photo: row.photo, type: 'rider' });
      }
    }
    loadReferrer();
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Hold onClose in a ref so the open-effect never re-runs when a parent
  // re-render recreates the callback (e.g. Home's hero rotation every 4s) —
  // re-running it would steal focus back to the first field mid-typing.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    firstFieldRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, mode]);

  if (!open) return null;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (siStatus === 'loading') return;
    setSiStatus('loading');
    setSiError('');
    const { error } = await signIn(siEmail.trim(), siPassword, signInCheck.token);
    if (error) {
      signInCheck.reset();
      setSiStatus('error');
      setSiError(error);
    } else {
      setSiStatus('idle');
      trackEvent('login', { method: 'email', source: source || 'join-modal' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'loading') return;
    // Honeypot tripped — pretend success, do nothing (bots fill hidden fields).
    if (company.trim()) {
      setStatus('success');
      return;
    }
    if (!joinCheck.token) return; // the button is off until the check passes
    setStatus('loading');
    setErrorMessage('');
    const { error } = await signUpMember({
      name: firstName,
      email,
      phone,
      password,
      smsOptIn: Boolean(phone.trim() && smsConsent),
      source,
      captchaToken: joinCheck.token,
    });
    if (error) {
      joinCheck.reset();
      setStatus('error');
      setErrorMessage(error);
    } else {
      setStatus('success');
      trackEvent('sign_up', { method: 'email', member_type: 'rider', source: source || 'join-modal' });
    }
  };

  // "Get the app" goes to /app, not straight to the web app: that page carries
  // both the App Store badge and the browser link, so the reader picks. Closes the
  // modal on the way so it is not left sitting over the page. Em-dash dropped per
  // the house rule while this line was open.
  const accessNote = (
    <p className="note">
      This creates your real, password-protected City Bucket List account, the same one
      you'll use in the CBL App.{' '}
      <Link to="/app" onClick={onClose}>Get the app →</Link>
    </p>
  );

  return (
    <div className="cbl-join" role="dialog" aria-modal="true" aria-labelledby="cbl-join-title">
      <style>{JOIN_CSS}</style>
      <div className="backdrop" onClick={onClose} />
      <div className="panel" ref={panelRef}>
        <button className="close" aria-label="Close" onClick={onClose}>✕</button>

        {session ? (
          <div className="success">
            <div className="mark" aria-hidden="true">✓</div>
            <h3>You're <span className="g">signed in.</span></h3>
            <p>Welcome back, {firstNameOf(profile, session)} — your member card is in the top-right corner.</p>
            <a className="alt" href={APP_URL} target="_blank" rel="noopener noreferrer">Open the CBL App →</a>
          </div>
        ) : status === 'success' ? (
          <div className="success">
            <div className="mark" aria-hidden="true">✓</div>
            <h3>You're <span className="g">in.</span></h3>
            <p>Your account is live — check your inbox for a welcome email, then sign into the CBL App with the email &amp; password you just created.</p>
            <a className="alt" href={APP_URL} target="_blank" rel="noopener noreferrer">Open the CBL App →</a>
          </div>
        ) : mode === 'signin' ? (
          <>
            <div className="eyebrow">welcome back</div>
            <h2 id="cbl-join-title">Sign <span className="it">in.</span></h2>
            <p className="sub">Use the email &amp; password from your City Bucket List account.</p>

            {siStatus === 'error' && <div className="alert err" role="alert">{siError}</div>}

            <form onSubmit={handleSignIn}>
              <div className="field">
                <label htmlFor="cbl-signin-email">Email <span className="req">*</span></label>
                <input
                  ref={firstFieldRef}
                  id="cbl-signin-email"
                  type="email"
                  value={siEmail}
                  onChange={(e) => setSiEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  autoComplete="email"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="cbl-signin-password">Password <span className="req">*</span></label>
                <input
                  id="cbl-signin-password"
                  type="password"
                  value={siPassword}
                  onChange={(e) => setSiPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
              </div>
              <TurnstileCheck key="signin" {...signInCheck.props} />
              <button type="submit" className="submit" disabled={siStatus === 'loading'}>
                {siStatus === 'loading' ? 'Signing in…' : 'Sign In'}
              </button>
              <p className="note">
                Forgot your password? <a href={APP_URL} target="_blank" rel="noopener noreferrer">Reset it in the app →</a>
              </p>
            </form>

            <div className="switch">New here?</div>
            <button type="button" className="alt" style={{ border: 0 }} onClick={() => setMode('signup')}>
              Create a Free Account →
            </button>
          </>
        ) : (
          <>
            <div className="eyebrow">join the list</div>
            <h2 id="cbl-join-title">Get in <span className="it">free.</span></h2>
            <p className="sub">Create your real, password-protected City Bucket List account — takes under a minute.</p>

            {referrer && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(201,151,66,.12)', border: '1px solid rgba(201,151,66,.4)', borderRadius: '12px', padding: '10px 14px', marginBottom: '16px' }}>
                <div style={{ width: '42px', height: '42px', borderRadius: '50%', overflow: 'hidden', background: GOLD, color: '#000', fontWeight: 'bold', display: 'grid', placeItems: 'center', flexShrink: 0, fontSize: '18px' }}>
                  {referrer.photo ? <img src={referrer.photo} alt={referrer.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (referrer.name?.charAt(0) || 'D')}
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: GOLD, fontFamily: MONO, textTransform: 'uppercase', letterSpacing: '.12em' }}>Invited by {referrer.type === 'driver' ? 'Driver' : 'Member'}</div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#fff' }}>{referrer.name}</div>
                </div>
              </div>
            )}

            {status === 'error' && <div className="alert err" role="alert">{errorMessage}</div>}

            <form onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="cbl-join-first">First name <span className="req">*</span></label>
                <input
                  ref={firstFieldRef}
                  id="cbl-join-first"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Enter your first name"
                  autoComplete="given-name"
                  maxLength={100}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="cbl-join-email">Email <span className="req">*</span></label>
                <input
                  id="cbl-join-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  autoComplete="email"
                  maxLength={200}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="cbl-join-cell">Cell <span className="req">*</span></label>
                <input
                  id="cbl-join-cell"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (!e.target.value.trim()) setSmsConsent(false);
                  }}
                  placeholder="(555) 123-4567"
                  autoComplete="tel"
                  maxLength={30}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="cbl-join-password">Password <span className="req">*</span></label>
                <input
                  id="cbl-join-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a password (min 6 characters)"
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={72}
                  required
                />
              </div>

              {phone.trim() !== '' && (
                <div className="sms-consent">
                  <input
                    id="cbl-join-sms"
                    type="checkbox"
                    checked={smsConsent}
                    onChange={(e) => setSmsConsent(e.target.checked)}
                  />
                  <label htmlFor="cbl-join-sms">
                    Text me local tips &amp; offers. Message &amp; data rates may apply.
                  </label>
                </div>
              )}

              {/* Honeypot — hidden from real users, bots fill it in */}
              <div className="hp" aria-hidden="true">
                <input
                  type="text"
                  name="company"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>

              <TurnstileCheck key="join" required {...joinCheck.props} />
              <button type="submit" className="submit" disabled={status === 'loading' || !joinCheck.token}>
                {status === 'loading' ? 'Creating account…' : 'Create My Free Account'}
              </button>
              {accessNote}
              <p className="note" style={{ textAlign: 'center' }}>
                Already a member?{' '}
                <button type="button" onClick={() => setMode('signin')} style={{ background: 'none', border: 0, color: GOLD, cursor: 'pointer', font: 'inherit', textDecoration: 'underline', padding: 0 }}>
                  Sign in here →
                </button>
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
