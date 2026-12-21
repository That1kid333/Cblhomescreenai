import { useState } from 'react';
import { Link } from 'react-router';
import {
  AGENT_CONNECT_FAQ,
  AGENT_CONNECT_URL,
  COMING_SOON,
  DRIVER_CAPABILITIES,
  RIDER_CAPABILITIES,
  SAFETY_POINTS,
} from '../../../shared/agentConnect';
import { APP_URL } from '../lib/constants';

/**
 * Agent Connect. Members connect their own AI assistant (Claude, ChatGPT, any app
 * that supports MCP custom connectors) to their CityBucketList account and use CBL
 * by asking. The facts (URL, capabilities, safety points, FAQ) live in
 * shared/agentConnect.ts so the prerendered HTML and structured data for crawlers
 * can never drift from what this page says.
 *
 * Follows the GetTheApp / FAQ page pattern: one scoped CSS string under
 * `.cbl-agent`, no nav or footer (the shared Layout supplies both), the canonical
 * 1280px column and 48px band padding.
 *
 * Legal framing, always: CBL is private-membership SOFTWARE. Riders book THEIR
 * chosen independent driver. Never "rideshare", never "CBL driver".
 * "Coming soon" items are labelled as such and must never be written as working.
 *
 * No em-dashes or en-dashes anywhere in this file. Commas, periods, parentheses.
 */

const DISPLAY = "'myriad-pro', 'Source Sans 3', sans-serif";
const BODY = "'myriad-pro', 'Source Sans 3', sans-serif";
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const ITALIC = "'Playfair Display', serif";

const AGENT_CSS = `
.cbl-agent { background:#0A0A0A; color:#fff; font-family:${BODY}; -webkit-font-smoothing:antialiased; }
.cbl-agent *,.cbl-agent *::before,.cbl-agent *::after { box-sizing:border-box; }
.cbl-agent p { text-wrap:pretty; }
.cbl-agent h1,.cbl-agent h2,.cbl-agent h3 { text-wrap:balance; margin:0; }

.cbl-agent .wrap { max-width:1280px; margin:0 auto; }
.cbl-agent section.band { padding:48px 48px 56px; }
.cbl-agent section.band.tight { padding:28px 48px 36px; }

.cbl-agent .eyebrow {
  display:inline-flex; align-items:center; gap:10px; font-family:${MONO};
  font-size:12px; letter-spacing:.14em; color:#fff; font-weight:700;
  text-transform:lowercase; margin-bottom:12px;
}
.cbl-agent .eyebrow::before {
  content:''; width:8px; height:8px; border-radius:50%; background:#C99742;
  animation:cbl-agent-pulse 2.4s ease-in-out infinite;
}
@keyframes cbl-agent-pulse { 0%,100%{opacity:1;} 50%{opacity:.35;} }
@media (prefers-reduced-motion:reduce) { .cbl-agent .eyebrow::before { animation:none; } }
.cbl-agent .section-eyebrow {
  font-family:${MONO}; font-size:12px; color:#C99742; letter-spacing:.18em;
  text-transform:uppercase; display:inline-flex; align-items:center; gap:10px; margin-bottom:12px;
}
.cbl-agent .section-eyebrow::before { content:''; width:28px; height:1px; background:#C99742; }
.cbl-agent .section-h2 {
  font-family:${DISPLAY}; font-weight:900; font-size:clamp(38px,4.4vw,60px);
  line-height:.95; letter-spacing:-.01em; text-transform:uppercase; margin:0 0 8px;
}
.cbl-agent .section-h2 .it {
  font-family:${ITALIC}; font-style:italic; color:#C99742; font-weight:600;
  text-transform:none; font-size:.6em; margin-left:8px;
}
.cbl-agent .section-lede { color:#B0B0B0; font-size:15px; line-height:1.55; max-width:62ch; margin:0 0 28px; }

/* ── hero ── */
.cbl-agent .hero {
  position:relative; overflow:hidden; padding:56px 48px 44px;
  background:
    radial-gradient(900px 420px at 20% 0%, rgba(201,151,66,.16), transparent 60%),
    linear-gradient(180deg,#151005 0%,#0A0A0A 70%);
}
.cbl-agent .hero .grid { display:grid; grid-template-columns:1.1fr .9fr; gap:48px; align-items:center; }
.cbl-agent h1.hero-title {
  font-family:${DISPLAY}; font-weight:900; font-size:clamp(52px,7vw,104px);
  line-height:.92; letter-spacing:-.015em; text-transform:uppercase;
}
.cbl-agent h1.hero-title .gold { color:#C99742; }
.cbl-agent .hero p.lede { margin-top:18px; max-width:560px; font-size:17px; line-height:1.5; color:#B0B0B0; }
.cbl-agent .hero p.lede b { color:#fff; font-weight:600; }
.cbl-agent .works-with { margin-top:14px; font-size:13px; color:#8A8A8A; }
.cbl-agent .works-with b { color:#B0B0B0; font-weight:600; }

/* connection URL box */
.cbl-agent .url-label { margin-top:26px; font-family:${MONO}; font-size:12px; letter-spacing:.14em; color:#C99742; text-transform:uppercase; }
.cbl-agent .url-box {
  margin-top:10px; display:flex; align-items:stretch; max-width:560px;
  background:#000; border:1px solid #3a2f17; border-radius:14px; overflow:hidden;
}
.cbl-agent .url-box code {
  flex:1; min-width:0; padding:15px 16px; font-family:${MONO}; font-size:15px; color:#fff;
  overflow-x:auto; white-space:nowrap; display:flex; align-items:center;
}
.cbl-agent .copy-btn {
  flex:none; display:inline-flex; align-items:center; gap:8px; cursor:pointer;
  background:#C99742; color:#000; border:0; padding:0 22px; min-height:52px;
  font-family:${BODY}; font-weight:800; font-size:13px; letter-spacing:.08em; text-transform:uppercase;
  transition:background .2s;
}
.cbl-agent .copy-btn:hover { background:#DDB15F; }
.cbl-agent .copy-btn:focus-visible { outline:2px solid #FDB913; outline-offset:-4px; }
.cbl-agent .copy-btn.done { background:#FDB913; }
.cbl-agent .copy-btn svg { width:16px; height:16px; stroke:currentColor; fill:none; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
.cbl-agent .url-help { margin-top:12px; font-size:13px; color:#8A8A8A; max-width:560px; line-height:1.5; }
.cbl-agent .url-help b { color:#B0B0B0; font-weight:600; }

/* example conversation */
.cbl-agent .chat {
  background:#0F0F0F; border:1px solid #262626; border-radius:22px; padding:20px 20px 22px;
  box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 0 1px #1a1a1a;
}
.cbl-agent .chat-top {
  display:flex; align-items:center; justify-content:space-between; gap:12px;
  padding-bottom:14px; margin-bottom:16px; border-bottom:1px solid #1f1f1f;
  font-family:${MONO}; font-size:11px; letter-spacing:.14em; text-transform:uppercase; color:#8A8A8A;
}
.cbl-agent .chat-top .dots { display:flex; gap:6px; }
.cbl-agent .chat-top .dots i { width:9px; height:9px; border-radius:50%; background:#2a2a2a; display:block; }
.cbl-agent .bubble { max-width:88%; padding:12px 15px; font-size:15px; line-height:1.45; border-radius:16px; margin-bottom:12px; }
.cbl-agent .bubble.you { margin-left:auto; background:#C99742; color:#000; font-weight:600; border-bottom-right-radius:4px; }
.cbl-agent .bubble.ai { background:#1a1a1a; color:#E8E8E8; border:1px solid #2a2a2a; border-bottom-left-radius:4px; }
.cbl-agent .bubble.ai b { color:#fff; }
.cbl-agent .chat-foot { margin-top:6px; font-size:12px; color:#8A8A8A; line-height:1.45; }

/* ── ask cards ── */
.cbl-agent .asks { display:grid; grid-template-columns:repeat(3,1fr); gap:18px; }
.cbl-agent .ask {
  background:#141414; border:1px solid #262626; border-radius:18px; padding:24px 24px 22px;
  display:flex; flex-direction:column; gap:12px;
}
.cbl-agent .ask .who { font-family:${MONO}; font-size:12px; letter-spacing:.18em; color:#C99742; text-transform:uppercase; }
.cbl-agent .ask q {
  font-family:${DISPLAY}; font-weight:900; font-size:25px; line-height:1.08; letter-spacing:-.005em;
  text-transform:uppercase; quotes:'\\201C' '\\201D'; color:#fff;
}
.cbl-agent .ask p { margin:0; color:#B0B0B0; font-size:14.5px; line-height:1.5; }

/* ── steps ── */
.cbl-agent .steps { display:grid; grid-template-columns:repeat(3,1fr); gap:18px; margin-top:8px; }
.cbl-agent .step {
  background:#141414; border:1px solid #262626; border-radius:18px; padding:26px 24px 24px;
  display:flex; flex-direction:column; gap:12px; min-height:230px;
}
.cbl-agent .step .n { font-family:${MONO}; font-size:12px; letter-spacing:.18em; color:#C99742; }
.cbl-agent .step h3 { font-family:${DISPLAY}; font-weight:900; font-size:26px; line-height:1; text-transform:uppercase; letter-spacing:-.01em; }
.cbl-agent .step p { margin:0; color:#B0B0B0; font-size:15px; line-height:1.5; }
.cbl-agent .step em { font-style:normal; color:#fff; font-weight:600; }
.cbl-agent .step .ic {
  width:52px; height:52px; border-radius:50%; border:2px solid #C99742;
  display:grid; place-items:center; margin-bottom:4px;
}
.cbl-agent .step .ic svg { width:26px; height:26px; stroke:#fff; fill:none; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.cbl-agent .step .mini-url {
  margin-top:auto; font-family:${MONO}; font-size:12.5px; color:#C99742; background:#000;
  border:1px solid #3a2f17; border-radius:10px; padding:9px 12px; overflow-wrap:anywhere;
}
.cbl-agent .after-steps { margin-top:20px; font-size:14px; color:#B0B0B0; }
.cbl-agent .after-steps b { color:#fff; font-weight:600; }

/* ── capabilities ── */
.cbl-agent .caps { display:grid; grid-template-columns:1.1fr .9fr; gap:18px; }
.cbl-agent .cap {
  background:#141414; border:1px solid #262626; border-radius:18px 0 18px 0; padding:28px 28px 26px;
}
.cbl-agent .cap h3 { font-family:${DISPLAY}; font-weight:900; font-size:32px; line-height:1; text-transform:uppercase; letter-spacing:-.01em; }
.cbl-agent .cap h3 .gold { color:#C99742; }
.cbl-agent .cap .sub { margin:8px 0 0; color:#8A8A8A; font-size:13.5px; }
.cbl-agent .cap ul { margin:18px 0 0; padding:0; list-style:none; display:flex; flex-direction:column; gap:12px; }
.cbl-agent .cap li { display:flex; gap:12px; align-items:flex-start; font-size:15px; line-height:1.45; color:#fff; }
.cbl-agent .cap li::before { content:''; flex:none; width:9px; height:9px; border-radius:50%; background:#C99742; margin-top:7px; }

/* ── safety ── */
.cbl-agent .safety { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; }
.cbl-agent .safe {
  border:1px solid #262626; border-radius:16px; padding:22px 22px 20px; background:
    linear-gradient(180deg,#121212,#0D0D0D);
}
.cbl-agent .safe .tick {
  width:30px; height:30px; border-radius:50%; border:2px solid #C99742; display:grid; place-items:center; margin-bottom:12px;
}
.cbl-agent .safe .tick svg { width:16px; height:16px; stroke:#C99742; fill:none; stroke-width:2.4; stroke-linecap:round; stroke-linejoin:round; }
.cbl-agent .safe h3 { font-family:${DISPLAY}; font-weight:900; font-size:19px; line-height:1.1; text-transform:uppercase; letter-spacing:-.005em; }
.cbl-agent .safe p { margin:8px 0 0; color:#B0B0B0; font-size:14.5px; line-height:1.5; }

/* ── coming soon ── */
.cbl-agent .soon {
  border:1px dashed #5a4620; border-radius:18px; padding:28px; background:rgba(201,151,66,.05);
  display:grid; grid-template-columns:.8fr 1.2fr; gap:32px; align-items:center;
}
.cbl-agent .soon .tag {
  display:inline-block; font-family:${MONO}; font-size:12px; letter-spacing:.16em; text-transform:uppercase;
  border:1px solid #C99742; color:#C99742; border-radius:999px; padding:5px 14px; margin-bottom:14px;
}
.cbl-agent .soon h3 { font-family:${DISPLAY}; font-weight:900; font-size:clamp(28px,3vw,40px); line-height:.98; text-transform:uppercase; }
.cbl-agent .soon p { margin:10px 0 0; color:#B0B0B0; font-size:14.5px; line-height:1.5; }
.cbl-agent .soon ul { margin:0; padding:0; list-style:none; display:flex; flex-direction:column; gap:12px; }
.cbl-agent .soon li { display:flex; gap:12px; align-items:center; font-size:16px; color:#fff; }
.cbl-agent .soon li::before { content:''; flex:none; width:14px; height:14px; border-radius:50%; border:2px dashed #C99742; }
.cbl-agent .soon li span { margin-left:auto; font-family:${MONO}; font-size:11px; letter-spacing:.14em; text-transform:uppercase; color:#8A8A8A; }

/* ── faq ── */
.cbl-agent .faq { display:grid; grid-template-columns:1fr 1fr; gap:16px 40px; margin-top:10px; }
.cbl-agent .q { border-top:1px solid #262626; padding:18px 0 6px; }
.cbl-agent .q h3 { margin:0 0 6px; font-family:${DISPLAY}; font-weight:700; font-size:18px; }
.cbl-agent .q p { margin:0; color:#B0B0B0; font-size:14.5px; line-height:1.5; }
.cbl-agent .q a { color:#C99742; }

/* ── closing band ── */
.cbl-agent .cta-band {
  border-top:1px solid #262626; padding:56px 48px 64px;
  background:linear-gradient(180deg,#0A0A0A,#120e05);
}
.cbl-agent .cta-band .wrap { display:grid; grid-template-columns:1.2fr .8fr; gap:40px; align-items:center; }
.cbl-agent .cta-band h2 {
  font-family:${DISPLAY}; font-weight:900; font-size:clamp(40px,5vw,72px);
  line-height:.92; text-transform:uppercase; letter-spacing:-.015em;
}
.cbl-agent .cta-band h2 .gold { color:#C99742; }
.cbl-agent .cta-band .closing-note { font-size:15px; line-height:1.55; color:#B0B0B0; }
.cbl-agent .cta-actions { display:flex; gap:12px; flex-wrap:wrap; margin-top:26px; }
.cbl-agent .btn-primary {
  display:inline-flex; align-items:center; background:#C99742; color:#000; border-radius:999px;
  padding:14px 28px; font-weight:800; font-size:14px; letter-spacing:.06em; text-transform:uppercase; text-decoration:none;
}
.cbl-agent .btn-primary:hover { background:#DDB15F; }
.cbl-agent .btn-ghost {
  display:inline-flex; align-items:center; gap:10px; border:1px solid #C99742; color:#fff;
  border-radius:999px; padding:13px 26px; font-weight:700; font-size:14px; letter-spacing:.04em;
  text-transform:uppercase; text-decoration:none; white-space:nowrap;
}
.cbl-agent .btn-ghost:hover { background:rgba(201,151,66,.14); }
.cbl-agent .btn-primary:focus-visible,.cbl-agent .btn-ghost:focus-visible { outline:2px solid #FDB913; outline-offset:3px; }

@media (max-width:900px) {
  .cbl-agent .hero,
  .cbl-agent section.band,
  .cbl-agent .cta-band { padding-left:24px; padding-right:24px; }
  .cbl-agent .hero { padding-top:36px; }
  .cbl-agent .hero .grid { grid-template-columns:1fr; gap:32px; }
  .cbl-agent .asks,
  .cbl-agent .steps,
  .cbl-agent .safety { grid-template-columns:1fr; }
  .cbl-agent .step { min-height:0; }
  .cbl-agent .caps { grid-template-columns:1fr; }
  .cbl-agent .soon { grid-template-columns:1fr; gap:20px; }
  .cbl-agent .faq { grid-template-columns:1fr; }
  .cbl-agent .cta-band .wrap { grid-template-columns:1fr; }
  .cbl-agent .section-h2 .it { display:block; margin-left:0; }
  .cbl-agent .cta-band h2 .gold { display:block; }
}
@media (max-width:480px) {
  .cbl-agent .hero,
  .cbl-agent section.band,
  .cbl-agent .cta-band { padding-left:16px; padding-right:16px; }
  .cbl-agent .url-box { flex-direction:column; }
  .cbl-agent .url-box code { font-size:14px; }
  .cbl-agent .copy-btn { justify-content:center; padding:0 22px; }
  .cbl-agent .ask q { font-size:22px; }
  .cbl-agent .cap { padding:24px 20px 22px; }
  .cbl-agent .soon { padding:22px 18px; }
  .cbl-agent .soon li { font-size:15px; flex-wrap:wrap; }
  .cbl-agent .soon li span { margin-left:26px; width:100%; }
}
`;

const EXAMPLES: { who: string; q: string; note: string }[] = [
  {
    who: 'Riders',
    q: 'Book my usual airport ride Friday at 6am',
    note: 'Your agent sets it up with your preferred driver, paying in person, and asks you to confirm before anything is booked.',
  },
  {
    who: 'Riders',
    q: 'What’s my driver’s price to PIT tomorrow 5pm?',
    note: 'You get the exact price from your driver for that trip, priced by CityBucketList’s servers.',
  },
  {
    who: 'Drivers',
    q: 'What’s on my schedule today?',
    note: 'Today’s rides and your upcoming schedule, without opening the app.',
  },
];

function CopyUrl() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(AGENT_CONNECT_URL);
    } catch {
      // Older browsers and non-secure contexts: select-and-copy fallback.
      const ta = document.createElement('textarea');
      ta.value = AGENT_CONNECT_URL;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(ta);
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  return (
    <>
      <div className="url-label" id="agent-url-label">
        Your connection URL
      </div>
      <div className="url-box">
        <code aria-labelledby="agent-url-label">{AGENT_CONNECT_URL}</code>
        <button type="button" className={`copy-btn${copied ? ' done' : ''}`} onClick={copy}>
          {copied ? (
            <>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Copied
            </>
          ) : (
            <>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15V6a2 2 0 0 1 2-2h9" />
              </svg>
              Copy URL
            </>
          )}
        </button>
      </div>
      <span role="status" aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {copied ? 'Connection URL copied to clipboard' : ''}
      </span>
      <p className="url-help">
        <b>Where do I get it in the app?</b> Settings, then Agent Connect. Same URL, one tap to copy.
      </p>
    </>
  );
}

export function AgentConnect() {
  return (
    <main className="cbl-agent">
      <style>{AGENT_CSS}</style>

      {/* ── Hero ── */}
      <section className="hero">
        <div className="wrap grid">
          <div>
            <div className="eyebrow">new · works with claude and chatgpt</div>
            <h1 className="hero-title">
              Agent
              <br />
              <span className="gold">Connect</span>
            </h1>
            <p className="lede">
              Connect your own AI assistant to your CityBucketList account and use CBL{' '}
              <b>by just asking.</b> Check a ride, get your driver&rsquo;s price, or see today&rsquo;s
              schedule in one sentence.
            </p>
            <CopyUrl />
            <p className="works-with">
              <b>Works with Claude, ChatGPT,</b> or any app that supports MCP custom connectors.
            </p>
          </div>

          <div>
            <div className="chat" role="img" aria-label="Example conversation: a member asks their AI assistant to book their usual airport ride, and the assistant asks them to confirm first">
              <div className="chat-top">
                <span className="dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span>example conversation</span>
              </div>
              <div className="bubble you">Book my usual airport ride Friday at 6am.</div>
              <div className="bubble ai">
                I can set that up with <b>your preferred driver</b> for Friday at 6:00 AM, paying in
                person. Want me to book it?
              </div>
              <div className="bubble you">Yes, book it.</div>
              <div className="bubble ai">Done. Your driver has the request. Ask me any time how it is going.</div>
              <p className="chat-foot">Nothing is booked until you say yes.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── What you can ask ── */}
      <section className="band">
        <div className="wrap">
          <div className="section-eyebrow">just ask</div>
          <h2 className="section-h2">
            What you can <span className="it">ask</span>
          </h2>
          <p className="section-lede">
            Say it the way you would say it to a person. Your AI assistant does the looking, and
            asks you before it books.
          </p>
          <div className="asks">
            {EXAMPLES.map((e) => (
              <div className="ask" key={e.q}>
                <div className="who">{e.who}</div>
                <q>{e.q}</q>
                <p>{e.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How to connect ── */}
      <section className="band">
        <div className="wrap">
          <div className="section-eyebrow">three steps</div>
          <h2 className="section-h2">
            Copy. Add. <span className="it">Approve.</span>
          </h2>
          <p className="section-lede">
            You need a CityBucketList account and an AI app that supports MCP custom connectors.
          </p>
          <div className="steps">
            <div className="step">
              <div className="ic">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="9" y="9" width="11" height="11" rx="2" />
                  <path d="M5 15V6a2 2 0 0 1 2-2h9" />
                </svg>
              </div>
              <div className="n">STEP 1</div>
              <h3>Copy the URL</h3>
              <p>
                In the CityBucketList app, go to <em>Settings, then Agent Connect</em> and copy the
                connection URL.
              </p>
              <div className="mini-url">{AGENT_CONNECT_URL}</div>
            </div>
            <div className="step">
              <div className="ic">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
                  <path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" />
                </svg>
              </div>
              <div className="n">STEP 2</div>
              <h3>Add it to your AI</h3>
              <p>
                In Claude, ChatGPT, or any app that supports MCP custom connectors, add the URL as a{' '}
                <em>custom connector.</em>
              </p>
            </div>
            <div className="step">
              <div className="ic">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" />
                  <path d="M9 12l2 2 4-4" />
                </svg>
              </div>
              <div className="n">STEP 3</div>
              <h3>Approve it</h3>
              <p>
                Approve the connection on the <em>CityBucketList sign-in screen.</em> Then ask away.
              </p>
            </div>
          </div>
          <p className="after-steps">
            Changed your mind? <b>Disconnect any time</b> from Settings, then Agent Connect.
          </p>
        </div>
      </section>

      {/* ── Riders and drivers ── */}
      <section className="band">
        <div className="wrap">
          <div className="section-eyebrow">available today</div>
          <h2 className="section-h2">
            For riders <span className="it">and drivers</span>
          </h2>
          <p className="section-lede">
            City Bucket List is private-membership software. Riders book with their own chosen
            independent driver, and your agent works the same way.
          </p>
          <div className="caps">
            <div className="cap">
              <h3>
                For <span className="gold">riders</span>
              </h3>
              <p className="sub">Ask your agent to&hellip;</p>
              <ul>
                {RIDER_CAPABILITIES.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="cap">
              <h3>
                For <span className="gold">drivers</span>
              </h3>
              <p className="sub">Independent drivers can ask their agent to&hellip;</p>
              <ul>
                {DRIVER_CAPABILITIES.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── Safety ── */}
      <section className="band">
        <div className="wrap">
          <div className="section-eyebrow">you stay in control</div>
          <h2 className="section-h2">
            Built to be <span className="it">safe</span>
          </h2>
          <p className="section-lede">
            An AI assistant is a guest on your account. These are the house rules.
          </p>
          <div className="safety">
            {SAFETY_POINTS.map((s) => (
              <div className="safe" key={s.title}>
                <div className="tick">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Coming soon ── */}
      <section className="band tight">
        <div className="wrap">
          <div className="soon">
            <div>
              <span className="tag">Coming soon</span>
              <h3>Not live yet</h3>
              <p>These do not work through Agent Connect today. We will say so here when they do.</p>
            </div>
            <ul>
              {COMING_SOON.map((c) => (
                <li key={c}>
                  {c}
                  <span>Coming soon</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="band">
        <div className="wrap">
          <div className="section-eyebrow">good to know</div>
          <h2 className="section-h2">
            Agent Connect <span className="it">questions</span>
          </h2>
          <div className="faq">
            {AGENT_CONNECT_FAQ.map((f) => (
              <div className="q" key={f.question}>
                <h3>{f.question}</h3>
                <p>{f.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Closing ── */}
      <section className="cta-band">
        <div className="wrap">
          <div>
            <h2>
              Ready to <span className="gold">just ask?</span>
            </h2>
            <div className="cta-actions">
              <a className="btn-primary" href={APP_URL} target="_blank" rel="noopener noreferrer">
                Open CityBucketList
              </a>
              <Link className="btn-ghost" to="/app">
                Get the app →
              </Link>
            </div>
          </div>
          <div className="closing-note">
            Agent Connect is in the CityBucketList app under Settings. New here? Joining as a rider
            is free. Questions about how CBL works? Read{' '}
            <Link to="/how-it-works" style={{ color: '#C99742' }}>
              How it works
            </Link>
            .
          </div>
        </div>
      </section>
    </main>
  );
}
