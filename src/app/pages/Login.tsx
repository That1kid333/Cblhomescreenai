/**
 * Login — Members-only sign-in / private-membership invitation page.
 * Ported from the Claude Design "CBL Login.html" file.
 *
 * Scoped under .cbl-login. Shared Layout provides nav + footer (so the design
 * file's own topbar/footer are intentionally dropped — the live site dropdown
 * comes from Layout.tsx, which already carries the correct AFFILIATES menu).
 *
 * Editorial typography matches the rest of the site (Myriad Pro + Playfair),
 * not the design file's Barlow Condensed, so it sits beside Transportation /
 * Affiliates / Concierge typographically. Hero map backdrop reuses
 * /eats/imagery/cbl-map-backdrop.jpg; the PMA seal lives at
 * /eats/imagery/cbl-pma-seal.png (uploaded alongside the page).
 *
 * The membership form ("Quick Join") creates a REAL, password-protected City
 * Bucket List account — same as the homepage JoinModal and the same account
 * type app.citybucketlist.com's own rider signup creates (see authClient.ts's
 * signUpMember). Members can sign into the app, the directory, and this
 * site with that password, and get the real welcome email.
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { APP_URL } from '../lib/constants';
import { useAuth, firstNameOf } from '../lib/auth';
import { signUpMember, authClient, lookupReferrerByCode } from '../lib/supabase/authClient';
import { captureRefFromUrl } from '../lib/referral';
import { trackEvent } from '../lib/analytics';
import { TurnstileCheck, useBotCheck } from '../components/TurnstileCheck';

const GOLD = '#C99742';
const DISPLAY = "'myriad-pro', 'Source Sans 3', sans-serif";
const BODY = "'myriad-pro', 'Source Sans 3', sans-serif";
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const ITALIC = "'Playfair Display', serif";
const MAP_BG = '/eats/imagery/cbl-map-backdrop.jpg';
const SEAL = '/eats/imagery/cbl-pma-seal.png';

const CSS = `
.cbl-login { background:#0A0A0A; color:#fff; font-family:${BODY}; -webkit-font-smoothing:antialiased; min-height:100vh; }
.cbl-login *,.cbl-login *::before,.cbl-login *::after { box-sizing:border-box; }
.cbl-login button { font-family:inherit; cursor:pointer; }
.cbl-login a { color:inherit; text-decoration:none; }
.cbl-login input, .cbl-login select, .cbl-login textarea { font-family:inherit; }

@keyframes cbl-pulse { 0%,100%{opacity:1;transform:scale(1);} 50%{opacity:.45;transform:scale(.85);} }
@keyframes cbl-rise  { from{opacity:0;transform:translateY(16px);} to{opacity:1;transform:translateY(0);} }

/* hero */
.cbl-login .hero {
  position:relative; overflow:hidden;
  background:
    linear-gradient(180deg, rgba(10,10,10,.25) 0%, rgba(10,10,10,.55) 45%, rgba(10,10,10,.92) 90%, #0A0A0A 100%),
    url('${MAP_BG}') center top / cover no-repeat;
  padding:22px 48px 30px;
}
.cbl-login .hero-inner { max-width:1280px; margin:0 auto; position:relative; z-index:2; }
.cbl-login .hero-streams { position:absolute; inset:0; z-index:1; pointer-events:none; }
.cbl-login .eyebrow {
  display:inline-flex; align-items:center; gap:10px;
  font-family:${MONO}; font-size:12px; letter-spacing:.14em;
  color:#fff; font-weight:700; text-transform:lowercase; margin-bottom:10px;
}
.cbl-login .eyebrow::before {
  content:''; width:8px; height:8px; border-radius:50%; flex-shrink:0;
  background:${GOLD}; animation:cbl-pulse 2.4s ease-in-out infinite;
}
/* One line always: full wording on desktop, "PMA" on phones/small tablets. */
.cbl-login .eyebrow { white-space:nowrap; }
.cbl-login .eyebrow .pma-abbr { display:none; }
@media (max-width:700px) {
  .cbl-login .eyebrow .pma-full { display:none; }
  .cbl-login .eyebrow .pma-abbr { display:inline; text-transform:uppercase; }
}
.cbl-login h1.hero-title {
  font-family:${DISPLAY}; font-weight:900;
  font-size:clamp(56px,7.4vw,108px); line-height:.9; letter-spacing:-.02em;
  text-transform:uppercase; color:#fff; margin:0;
}
.cbl-login .hero-subtitle {
  display:flex; align-items:baseline; gap:14px; flex-wrap:wrap; margin-top:4px;
  font-family:${DISPLAY}; font-weight:900;
  font-size:clamp(28px,3vw,44px); text-transform:uppercase;
  letter-spacing:-.005em; line-height:1; color:${GOLD};
}
.cbl-login .hero-subtitle .it {
  font-family:${ITALIC}; font-style:italic; font-weight:600;
  color:${GOLD}; text-transform:none; letter-spacing:0; font-size:.84em;
}
.cbl-login .hero .lede { margin-top:14px; max-width:640px; font-size:16px; line-height:1.5; color:#B8B8B8; }

/* card */
.cbl-login .card-wrap { padding:0 48px 56px; }
.cbl-login .card {
  position:relative; overflow:hidden;
  max-width:960px; margin:0;
  background:
    radial-gradient(120% 80% at 20% 0%, rgba(201,151,66,.06), rgba(201,151,66,0) 60%),
    #121212;
  border:1px solid rgba(255,255,255,.08);
  border-radius:22px 0 22px 0;
  box-shadow:0 30px 70px rgba(0,0,0,.5);
  display:grid; grid-template-columns:0.92fr 1.08fr;
  animation:cbl-rise .6s ease both;
}
.cbl-login .card > .col { padding:48px 46px; }

/* left — seal pane */
.cbl-login .seal-pane {
  position:relative; display:flex; flex-direction:column; align-items:center;
  text-align:center; justify-content:center;
  border-right:1px solid rgba(255,255,255,.07);
  background:linear-gradient(180deg, rgba(255,255,255,.015), rgba(255,255,255,0));
}
.cbl-login .seal-wrap { position:relative; margin-bottom:22px; }
.cbl-login .seal-wrap::before {
  content:''; position:absolute; inset:-14%;
  background:radial-gradient(circle at 50% 45%,
    rgba(201,151,66,.30) 0%, rgba(201,151,66,.10) 38%, rgba(201,151,66,0) 68%);
  z-index:0;
}
.cbl-login .seal {
  position:relative; z-index:1; width:300px; max-width:60vw; height:auto;
  display:block; filter:drop-shadow(0 16px 40px rgba(0,0,0,.55));
}
.cbl-login .seal-title {
  font-family:${DISPLAY}; font-weight:900;
  font-size:34px; line-height:.94; letter-spacing:-.01em;
  text-transform:uppercase; color:#fff; margin:0;
}
.cbl-login .seal-title .it {
  display:block; font-family:${ITALIC}; font-style:italic;
  font-weight:600; font-size:.5em; color:${GOLD};
  text-transform:none; margin-top:7px;
}
.cbl-login .seal-copy { max-width:380px; margin:14px auto 0; font-size:14.5px; line-height:1.6; color:#ababab; }
.cbl-login .trust-row { display:flex; flex-wrap:wrap; justify-content:center; gap:9px; margin-top:22px; }
.cbl-login .trust {
  font-family:${MONO}; font-size:10px;
  letter-spacing:.12em; text-transform:uppercase; color:${GOLD};
  border:1px solid rgba(201,151,66,.34); border-radius:999px;
  padding:7px 13px; background:rgba(201,151,66,.06);
}

/* right — form pane */
.cbl-login .form-pane { display:flex; flex-direction:column; }
.cbl-login .form-eyebrow {
  font-family:${MONO}; font-size:11px;
  letter-spacing:.18em; text-transform:uppercase; color:#707070; margin-bottom:10px;
}
.cbl-login .form-head {
  font-family:${DISPLAY}; font-weight:900;
  font-size:34px; line-height:.96; letter-spacing:-.01em;
  text-transform:uppercase; margin:0 0 26px;
}
.cbl-login .form-head .g { color:${GOLD}; }
.cbl-login .label {
  display:block; font-family:${MONO}; font-size:11px;
  letter-spacing:.16em; text-transform:uppercase; color:#8f8f8f; margin:0 0 8px 2px;
}
.cbl-login .label .req { color:${GOLD}; }
.cbl-login .field { position:relative; margin-bottom:16px; }
.cbl-login .field input {
  width:100%; background:#0A0A0A; color:#fff; font-size:15px;
  border:1px solid rgba(255,255,255,.12); border-radius:12px;
  padding:13px 14px; transition:border-color .2s, box-shadow .2s, background .2s;
}
.cbl-login .field input::placeholder { color:#6a6a6a; }
.cbl-login .field input:focus {
  outline:none; border-color:${GOLD}; background:rgba(201,151,66,.05);
  box-shadow:0 0 0 4px rgba(201,151,66,.16);
}
.cbl-login .grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:0 16px; }
.cbl-login .opt { text-transform:none; letter-spacing:0; color:#6f6f6f; }

.cbl-login .divider { height:1px; background:rgba(255,255,255,.08); margin:8px 0 18px; }
.cbl-login .consent { display:flex; align-items:flex-start; gap:11px; margin:0 2px 22px; }
.cbl-login .consent input {
  appearance:none; -webkit-appearance:none; flex-shrink:0;
  width:19px; height:19px; margin-top:1px; border:1.5px solid rgba(255,255,255,.28);
  border-radius:5px; background:rgba(255,255,255,.04); cursor:pointer; position:relative;
  transition:background .2s, border-color .2s;
}
.cbl-login .consent input:checked { background:${GOLD}; border-color:${GOLD}; }
.cbl-login .consent input:checked::after {
  content:''; position:absolute; left:5.5px; top:2px; width:5px; height:9px;
  border:solid #000; border-width:0 2px 2px 0; transform:rotate(45deg);
}
.cbl-login .consent label { font-size:12.5px; line-height:1.5; color:#9a9a9a; cursor:pointer; }
.cbl-login .consent a { color:${GOLD}; text-decoration:underline; text-underline-offset:2px; }

.cbl-login .btn {
  border:0; cursor:pointer; font-family:${DISPLAY}; font-weight:800;
  letter-spacing:.05em; text-transform:uppercase;
  transition:transform .12s, background .2s, box-shadow .2s;
}
.cbl-login .btn:active { transform:translateY(1px); }
.cbl-login .btn-primary {
  width:100%; border-radius:999px; font-size:15px; padding:14px 44px; letter-spacing:.14em;
  background:${GOLD}; color:#000;
  display:inline-flex; align-items:center; justify-content:center; gap:10px;
  box-shadow:0 10px 26px rgba(201,151,66,.3);
}
.cbl-login .btn-primary:hover { background:#DDB15F; }
.cbl-login .btn-primary .arr { font-size:15px; }

.cbl-login .switch {
  display:flex; align-items:center; gap:14px; margin:20px 0 14px;
  color:${GOLD}; font-size:13px; font-weight:900; letter-spacing:.06em; text-transform:uppercase;
}
.cbl-login .switch::before, .cbl-login .switch::after {
  content:''; flex:1; height:1px; background:rgba(201,151,66,.4);
}
.cbl-login .btn-ghost {
  width:100%; border-radius:999px; font-size:15px; padding:14px 44px; letter-spacing:.14em;
  background:transparent; color:${GOLD}; border:1.5px solid rgba(201,151,66,.5);
  display:inline-flex; align-items:center; justify-content:center; gap:10px;
  font-family:${DISPLAY}; font-weight:800; text-transform:uppercase;
  transition:transform .12s, background .2s, border-color .2s;
}
.cbl-login .btn-ghost:hover { background:rgba(201,151,66,.1); border-color:${GOLD}; color:#DDB15F; }
.cbl-login .btn-primary:disabled { background:#555; cursor:not-allowed; box-shadow:none; }
.cbl-login .respond {
  margin-top:18px; font-family:${MONO}; font-size:10.5px;
  letter-spacing:.14em; text-transform:uppercase; color:#6f6f6f;
}

.cbl-login .perks { list-style:none; margin:0 0 18px; padding:0; display:flex; flex-direction:column; gap:9px; }
.cbl-login .perks li { position:relative; padding-left:22px; font-size:13.5px; line-height:1.45; color:#B8B8B8; }
.cbl-login .perks li::before { content:''; position:absolute; left:0; top:9px; width:13px; height:1.5px; background:${GOLD}; }
.cbl-login .perks li b { color:#fff; }
.cbl-login .btn-ghost:disabled { opacity:.5; cursor:not-allowed; }
.cbl-login .signin-line { margin-top:18px; text-align:center; font-size:13px; color:#8a8a8a; }
.cbl-login .signin-line a, .cbl-login .signin-line button.linklike { color:${GOLD}; font-weight:700; background:none; border:0; cursor:pointer; font-size:inherit; font-family:inherit; padding:0; }
.cbl-login .signin-line a:hover, .cbl-login .signin-line button.linklike:hover { text-decoration:underline; }
.cbl-login .si-form { margin-top:16px; padding-top:16px; border-top:1px solid rgba(255,255,255,.08); }
.cbl-login .si-form .forgot { display:block; text-align:center; margin-top:10px; font-size:12px; color:#8a8a8a; text-decoration:none; }
.cbl-login .si-form .forgot:hover { color:${GOLD}; }

.cbl-login .alert { border-radius:12px; padding:11px 14px; font-size:13.5px; line-height:1.45; margin-bottom:16px; }
.cbl-login .alert.err { background:rgba(220,60,60,.12); border:1px solid rgba(220,60,60,.4); color:#f0b3b3; }

.cbl-login .note { font-size:12.5px; line-height:1.55; color:#8a8a8a; margin:14px 2px 0; }
.cbl-login .note a { color:${GOLD}; text-decoration:none; white-space:nowrap; }
.cbl-login .note a:hover { text-decoration:underline; }

.cbl-login .success { text-align:center; padding:24px 0; }
.cbl-login .success .mark { width:56px; height:56px; margin:0 auto 16px; border-radius:50%; border:2px solid ${GOLD}; display:grid; place-items:center; color:${GOLD}; font-size:26px; }
.cbl-login .success h3 { font-family:${DISPLAY}; font-weight:900; font-size:30px; text-transform:uppercase; color:#fff; margin:0 0 8px; }
.cbl-login .success h3 .g { color:${GOLD}; }
.cbl-login .success p { font-size:14.5px; line-height:1.55; color:#B8B8B8; margin:0 0 20px; }

.cbl-login .hp { position:absolute; left:-9999px; top:-9999px; }

/* responsive */
@media (max-width:980px) {
  .cbl-login .card { grid-template-columns:1fr; }
  /* Action first on mobile: signup pane on top, seal/brand story below. */
  .cbl-login .form-pane { order:1; }
  .cbl-login .seal-pane { order:2; border-right:0; border-top:1px solid rgba(255,255,255,.07); }
}
@media (max-width:560px) {
  .cbl-login .hero, .cbl-login .card-wrap { padding-left:18px; padding-right:18px; }
  /* Keep the signup pane inside the first viewport: compact hero, no lede
     (the seal pane below carries the story), tightened fields, no perks. */
  .cbl-login .hero { padding-top:14px; padding-bottom:14px; }
  .cbl-login .eyebrow { margin-bottom:4px; font-size:10.5px; }
  .cbl-login h1.hero-title { font-size:clamp(38px,11vw,52px); }
  .cbl-login .hero-subtitle { font-size:clamp(20px,5.5vw,26px); margin-top:2px; }
  .cbl-login .hero .lede { display:none; }
  .cbl-login .card-wrap { padding-bottom:28px; }
  .cbl-login .card > .col { padding:20px 18px; }
  .cbl-login .grid-2 { grid-template-columns:1fr; }
  .cbl-login .perks { display:none; }
  .cbl-login .form-eyebrow { display:none; }
  .cbl-login .form-head { font-size:24px; margin-bottom:14px; }
  .cbl-login .btn-primary, .cbl-login .btn-ghost { padding:12px 30px; font-size:13.5px; }
  .cbl-login .note { margin-top:10px; font-size:11.5px; }
  .cbl-login .switch { margin:14px 0 12px; }
  .cbl-login .label { margin-bottom:5px; }
  .cbl-login .field { margin-bottom:10px; }
  .cbl-login .field input { padding:10px 12px; font-size:14px; }
  .cbl-login .divider { margin:4px 0 12px; }
  .cbl-login .consent { margin-bottom:14px; }
  .cbl-login .consent label { font-size:11.5px; }
  .cbl-login .signin-line { margin-top:12px; font-size:12.5px; }
  .cbl-login .respond { display:none; }
}
`;

export function Login() {
  const navigate = useNavigate();
  const { session, profile, signIn } = useAuth();
  const [signinOpen, setSigninOpen] = useState(true);
  const [siEmail, setSiEmail] = useState('');
  const [siPassword, setSiPassword] = useState('');
  const [siStatus, setSiStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const [siError, setSiError] = useState('');

  const joinCheck = useBotCheck();
  const signInCheck = useBotCheck();

  const handleSignIn = async (e: React.FormEvent | React.KeyboardEvent) => {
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
      navigate('/');
    }
  };

  const [referrer, setReferrer] = useState<{ name: string; photo: string | null; type: 'driver' | 'rider' } | null>(null);

  useEffect(() => {
    const refCode = captureRefFromUrl();
    if (!refCode) return;

    let cancelled = false;
    async function loadReferrer() {
      const row = await lookupReferrerByCode(refCode);
      if (cancelled || !row) return;
      if (row.referrer_type === 'driver' && row.driver_id != null) {
        setReferrer({ name: row.display_name || 'Driver', photo: row.photo, type: 'driver' });
        // Auto open sign up tab if arriving via referral link
        setSigninOpen(false);
      } else if (row.referrer_type === 'rider' && row.rider_id) {
        setReferrer({ name: row.display_name || 'Fellow Rider', photo: row.photo, type: 'rider' });
        setSigninOpen(false);
      }
    }
    loadReferrer();
    return () => {
      cancelled = true;
    };
  }, []);

  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [smsConsent, setSmsConsent] = useState(false);
  const [company, setCompany] = useState(''); // honeypot
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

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
      captchaToken: joinCheck.token,
    });
    if (error) {
      joinCheck.reset();
      setStatus('error');
      setErrorMessage(error);
    } else {
      setStatus('success');
      trackEvent('sign_up', { method: 'email', member_type: 'rider', source: 'login-page' });
    }
  };

  return (
    <main className="cbl-login">
      <style>{CSS}</style>

      {/* HERO */}
      <section className="hero cbl-light-streams">
        {/* first child = dedicated streak layer (hosts 2 of the 4 light streams), under the copy */}
        <div className="hero-streams" aria-hidden="true" />
        <div className="hero-inner">
          <div className="eyebrow">
            members only · <span className="pma-full">private membership association</span>
            <span className="pma-abbr">pma</span>
          </div>
          <h1 className="hero-title">Login</h1>
          <div className="hero-subtitle">
            <span>Welcome back.</span>
            <span className="it">Let's ride.</span>
          </div>
          <p className="lede">
            Create your free password-protected membership for the complete experience — full
            blog &amp; directory access, plus rides from your local independent-contractor
            drivers in the CBL App. In a hurry? The two-step quick join keeps you in the loop,
            no password needed.
          </p>
        </div>
      </section>

      {/* MEMBERSHIP CARD */}
      <div className="card-wrap">
        <div className="card">

          {/* Left: PMA seal */}
          <div className="col seal-pane">
            <div className="seal-wrap">
              <img className="seal" src={SEAL} alt="CityBucketList Private Membership Association Seal" />
            </div>
            <h2 className="seal-title">
              More than a ride.
              <span className="it">It's a membership.</span>
            </h2>
            <p className="seal-copy">
              CityBucketList is a Private Membership Association. Explore the directory, discover
              local restaurants, attractions, and stays — then download the CBL App to connect with
              your local independent-contractor drivers.
            </p>
            <div className="trust-row">
              <span className="trust">100% Free to Join</span>
              <span className="trust">Full Directory Access</span>
              <span className="trust">Local Spots &amp; Stays</span>
              <span className="trust">Rides via CBL App</span>
            </div>
          </div>

          {/* Right: form */}
          <div className="col form-pane">
            <div className="form-eyebrow">Welcome</div>

            {session ? (
              <div className="success">
                <div className="mark" aria-hidden="true">✓</div>
                <h3>You're <span className="g">signed in.</span></h3>
                <p>Welcome back, {firstNameOf(profile, session)} — your member card is in the top-right corner.</p>
                <a className="btn btn-primary" href={APP_URL} target="_blank" rel="noopener noreferrer">Open App Dashboard →</a>
              </div>
            ) : signinOpen ? (
              <>
                <h2 className="form-head">Sign In <span className="g">to CBL</span></h2>
                <form onSubmit={handleSignIn}>
                  {siStatus === 'error' && <div className="alert err" role="alert">{siError}</div>}
                  <div className="field">
                    <label className="label" htmlFor="si-email">Email <span className="req">*</span></label>
                    <input
                      type="email"
                      id="si-email"
                      placeholder="your.email@example.com"
                      autoComplete="email"
                      value={siEmail}
                      onChange={(e) => setSiEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="si-password">Password <span className="req">*</span></label>
                    <input
                      type="password"
                      id="si-password"
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      value={siPassword}
                      onChange={(e) => setSiPassword(e.target.value)}
                      required
                    />
                  </div>
                  <TurnstileCheck key="signin" {...signInCheck.props} />
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={siStatus === 'loading'}
                  >
                    {siStatus === 'loading' ? 'Signing in…' : <>Sign In <span className="arr">→</span></>}
                  </button>
                  <a className="forgot" href={APP_URL} target="_blank" rel="noopener noreferrer">Forgot password? Reset it in the app →</a>
                </form>

                <div className="switch">New to City Bucket List?</div>
                <button type="button" className="btn btn-ghost" onClick={() => setSigninOpen(false)}>
                  Join / Sign Up →
                </button>
              </>
            ) : (
              <>
                <h2 className="form-head">Private Membership <span className="g">Invitation</span></h2>
                {status === 'success' ? (
                  <div className="success">
                    <div className="mark" aria-hidden="true">✓</div>
                    <h3>You're <span className="g">in.</span></h3>
                    <p>Check your inbox — we'll keep you posted on the best of the city.</p>
                    <a className="btn btn-primary" href={APP_URL} target="_blank" rel="noopener noreferrer">Open the CBL App →</a>
                    <p className="note">
                      Your account is live — check your inbox for a welcome email, then sign into
                      the CBL App with the email &amp; password you just created.
                    </p>
                  </div>
                ) : (
                  <>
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

                    <ul className="perks">
                      <li><b>Full blog &amp; directory access</b> — post, save spots, member pricing</li>
                      <li><b>Rides with your own driver</b> — schedule &amp; message from the app</li>
                      <li><b>Buckee, your AI concierge</b> — plus savings in every partner city</li>
                    </ul>

                    <form onSubmit={handleSubmit}>
                      {status === 'error' && <div className="alert err" role="alert">{errorMessage}</div>}

                      <div className="grid-2">
                        <div className="field">
                          <label className="label" htmlFor="first">First name <span className="req">*</span></label>
                          <input
                            type="text"
                            id="first"
                            name="first"
                            placeholder="Enter your first name"
                            autoComplete="given-name"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            maxLength={100}
                            required
                          />
                        </div>
                        <div className="field">
                          <label className="label" htmlFor="cell">Cell <span className="req">*</span></label>
                          <input
                            type="tel"
                            id="cell"
                            name="cell"
                            placeholder="(555) 123-4567"
                            autoComplete="tel"
                            value={phone}
                            onChange={(e) => {
                              setPhone(e.target.value);
                              if (!e.target.value.trim()) setSmsConsent(false);
                            }}
                            maxLength={30}
                            required
                          />
                        </div>
                      </div>

                      <div className="field">
                        <label className="label" htmlFor="email">Email <span className="req">*</span></label>
                        <input
                          type="email"
                          id="email"
                          name="email"
                          placeholder="your.email@example.com"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          maxLength={200}
                          required
                        />
                      </div>

                      <div className="field">
                        <label className="label" htmlFor="join-password">Password <span className="req">*</span></label>
                        <input
                          type="password"
                          id="join-password"
                          name="password"
                          placeholder="Create a password (min 6 characters)"
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          minLength={6}
                          maxLength={72}
                          required
                        />
                      </div>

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

                      <div className="divider" />

                      <div className="consent">
                        <input
                          type="checkbox"
                          id="sms"
                          checked={smsConsent}
                          disabled={!phone.trim()}
                          onChange={(e) => setSmsConsent(e.target.checked)}
                        />
                        <label htmlFor="sms">
                          I agree to receive SMS notifications from CityBucketList.com. Message &amp; data
                          rates may apply. <a href="/terms#privacy-policy">See our Privacy policy.</a>
                        </label>
                      </div>

                      <TurnstileCheck key="join" required {...joinCheck.props} />
                      <button type="submit" className="btn btn-primary" disabled={status === 'loading' || !joinCheck.token}>
                        {status === 'loading' ? 'Creating account…' : <>Create My Free Account <span className="arr">→</span></>}
                      </button>

                      <p className="note" style={{ textAlign: 'center' }}>
                        100% free · password-protected · everything unlocked
                      </p>

                      <div className="signin-line">
                        Already a member?{' '}
                        <button type="button" className="linklike" onClick={() => setSigninOpen(true)}>
                          Sign in here →
                        </button>
                      </div>

                      <div className="respond">Free to join · Directory access · Earn on every local spot you bring</div>
                    </form>
                  </>
                )}
              </>
            )}
          </div>

        </div>
      </div>
    </main>
  );
}
