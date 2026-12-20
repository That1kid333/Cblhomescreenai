import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router';
// Below-the-fold art as WebP, sized to how big it is drawn (Nov 2026 speed fix:
// the PNG originals were 300 KB to 1 MB each and Google's phone test waited on them).
import buckeeImage from '../../assets/buckee.webp';
import buckeeServerImg from '../../assets/buckee_server.webp';
import cittyImage from '../../assets/citty.webp';
import listyImage from '../../assets/listy.webp';
import riderDashboardImg from '../../assets/app/phone-dashboard-2x.webp';
import appStoreBadge from '../../assets/app/app-store-badge.svg';
import googlePlayBadge from '../../assets/app/google-play-badge.png';
import { APP_URL } from '../lib/constants';
import { JoinModal } from '../components/JoinModal';
import { useAuth } from '../lib/auth';

/**
 * Home — re-skinned to match the rest of the site (Our Story / Explore /
 * Affiliates): dark canvas, gold (#C99742) accents, Myriad Pro display headers
 * with Playfair Display italic accents, mono eyebrow labels, the shared
 * map-backdrop hero, and the angled-corner card treatment.
 *
 * The original single-viewport showcase has been re-imagined as a scrolling
 * page, but the function carried over from the old home is preserved: the hero
 * auto-rotates through six panels (4 categories + blog + directory), pauses on
 * hover, and the category / link chips highlight in sync with the active panel.
 * Previous version archived at Home.old.tsx.
 */

const GOLD = '#C99742';
const DISPLAY = "'myriad-pro', 'Source Sans 3', sans-serif";
const BODY = "'myriad-pro', 'Source Sans 3', sans-serif";
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const ITALIC = "'Playfair Display', serif";

const MAP_BG = '/eats/imagery/cbl-map-backdrop.jpg';

/**
 * Hero slide images live in public/hero as fixed-name WebP files (640 px for
 * phones, up to 1200 px for desktop) instead of hashed PNG imports. The fixed
 * name lets the prerender edge function preload the first slide in the HTML
 * itself, so the phone's main image no longer waits for the JavaScript to load.
 * Regenerate both sizes from the originals in src/assets if a slide changes.
 * The first slide's file name is mirrored in netlify/edge-functions/prerender.ts.
 */
type HeroImg = { src: string; srcSet: string };
const heroImg = (key: string, bigWidth: number): HeroImg => ({
  src: `/hero/home-${key}-640.webp`,
  srcSet: `/hero/home-${key}-640.webp 640w, /hero/home-${key}-1200.webp ${bigWidth}w`,
});
const HERO_SIZES = '(max-width: 1000px) 100vw, 46vw';
// Blog + directory cards further down reuse the slide art at card size.
const blogImage = '/hero/home-blog-640.webp';
const directoryImage = '/hero/home-directory-640.webp';


type Slide = {
  key: string;
  image: HeroImg;
  alt: string;
  headline: React.ReactNode;
  caption: React.ReactNode;
  /** Optional CSS object-position for the hero image (e.g. to keep a subject
   * that sits near the top from being cropped in the short mobile banner). */
  imgPos?: string;
};

const SLIDES: Slide[] = [
  {
    key: 'transportation',
    image: heroImg('ride', 1000),
    alt: 'Transportation Services',
    headline: (
      <>
        <span className="ln">Need a ride?</span>{' '}
        <span className="ln">Arrive safe.</span>{' '}
        <span className="ln gold">Save more.</span>
      </>
    ),
    caption: (
      <>
        Private, scheduled rides:{' '}
        <a href={APP_URL} target="_blank" rel="noopener noreferrer" className="cap-link">
          book a ride
        </a>
      </>
    ),
  },
  {
    key: 'travels',
    image: heroImg('travels', 1200),
    alt: 'Hotel Concierge Services',
    headline: (
      <>
        <span className="ln">Travel smart.</span>{' '}
        <span className="ln">Live local.</span>{' '}
        <span className="ln gold">Save more.</span>
      </>
    ),
    caption: (
      <>
        Hotel concierge available:{' '}
        <Link to="/concierge" className="cap-link">
          sign up
        </Link>
      </>
    ),
  },
  {
    key: 'eats',
    image: heroImg('eats', 1200),
    alt: 'Dining and Restaurants',
    imgPos: '50% 18%', // keep the waiter's head from being cropped in the short mobile banner
    headline: (
      <>
        <span className="ln">Hungry?</span>{' '}
        <span className="ln">Eat local.</span>{' '}
        <span className="ln gold">Save more.</span>
      </>
    ),
    caption: (
      <>
        Local restaurant deals:{' '}
        <Link to="/eats-and-drinks" className="cap-link">
          explore dining
        </Link>
      </>
    ),
  },
  {
    key: 'attractions',
    image: heroImg('attractions', 1050),
    alt: 'Local Attractions',
    headline: (
      <>
        <span className="ln">Bored?</span>{' '}
        <span className="ln">Explore local.</span>{' '}
        <span className="ln gold">Save more.</span>
      </>
    ),
    caption: (
      <>
        Local experiences:{' '}
        <Link to="/attractions" className="cap-link">
          start exploring
        </Link>
      </>
    ),
  },
  {
    key: 'blog',
    image: heroImg('blog', 1024),
    alt: 'CBL Blog',
    headline: (
      <>
        <span className="ln">Stay in the</span>{' '}
        <span className="ln">know.</span>{' '}
        <span className="ln gold">Read local.</span>
      </>
    ),
    caption: (
      <>
        Guides, tips & stories:{' '}
        <Link to="/blog" className="cap-link">
          read the blog
        </Link>
      </>
    ),
  },
  {
    key: 'directory',
    image: heroImg('directory', 1024),
    alt: 'CBL Directory',
    headline: (
      <>
        <span className="ln">Find local</span>{' '}
        <span className="ln">businesses.</span>{' '}
        <span className="ln gold">Connect more.</span>
      </>
    ),
    caption: (
      <>
        Local business directory:{' '}
        <Link to="/directory" className="cap-link">
          browse now
        </Link>
      </>
    ),
  },
];

const CATEGORIES = [
  { key: 'transportation', label: 'Transportation', to: '/transportation' },
  { key: 'travels', label: 'Travels', to: '/travels' },
  { key: 'eats', label: 'Eats & Drinks', to: '/eats-and-drinks' },
  { key: 'attractions', label: 'Attractions', to: '/attractions' },
];

// The category each rotating slide belongs to — used for the mobile banner's single
// contextual pill (replaces the redundant 6-button grid on phones).
const SLIDE_CAT: Record<string, { label: string; to: string }> = {
  transportation: { label: 'Transportation', to: '/transportation' },
  travels: { label: 'Travels', to: '/travels' },
  eats: { label: 'Eats & Drinks', to: '/eats-and-drinks' },
  attractions: { label: 'Attractions', to: '/attractions' },
  blog: { label: 'CBL Blog', to: '/blog' },
  directory: { label: 'Directory', to: '/directory' },
};

const APP_FEATURES = [
  { t: 'Meet Buckee', d: 'Your AI travel buddy builds personalized itineraries and local insider tips on demand.' },
  { t: 'Book in seconds', d: 'Trusted rides, dining, and attractions, all from one membership on any device.' },
  { t: 'Your preferred driver', d: 'Schedule and message your own private driver, right from the dashboard.' },
  { t: 'Your digital business card', d: 'Every member gets a personal QR code to share with friends, drivers, and local spots. When they join under your code, you earn.' },
  { t: 'Save more', d: 'Member savings and partner offers across every city you visit. Joining is free.' },
];

// Circular nav icons carried over from the original homepage (CategoryButton +
// the old Blog/Directory widgets). Re-stroked with currentColor so each badge
// inherits its chip's color — white by default, gold when active/hovered.
const ICON_VIEWBOX: Record<string, string> = {
  travels: '0 0 70 70',
  transportation: '0 0 70 70',
  eats: '0 0 70 70',
  attractions: '0 0 70 70',
  blog: '0 0 100 100',
  directory: '0 0 100 100',
};

const CHIP_ICONS: Record<string, React.ReactNode> = {
  travels: (
    <g transform="translate(35, 35) scale(1.4) translate(-151.67, -85.68)" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M170.53,69.41c1.35.94-.05,4-1.36,5.82s-7.37,6.76-7.37,6.76l4.29,19.04-1.82,1.85-8.28-15.65-8.33,7.92,1.46,6.91-1.06.81-3.99-6.46" />
      <path d="M170.87,69.76c-.94-1.35-4,.05-5.82,1.36s-6.76,7.37-6.76,7.37l-19.04-4.29-1.85,1.82,15.65,8.28-7.92,8.33-6.91-1.46-.81,1.06,6.46,3.99" />
    </g>
  ),
  transportation: (
    <g transform="translate(35, 35) scale(1.4) translate(-372, -86)" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M358.22,80.37l-2.38,3.89c-.46.75-.66,1.61-.56,2.47l.95,8.15h16.14" />
      <path d="M358.22,80.37s-1.01-.87-2.55-1.09c-1.54-.22-2.6-.06-2.79.53-.23.72-1.26,2.3,1.33,2.38" />
      <path d="M372.72,74.31s-8.93-.12-10.73.74c-1.58.75-3.35,4.42-3.77,5.32" />
      <path d="M366.43,88.28s-2.2-.12-5.19-.23c-2.99-.12-2.42-2.03-2.42-2.03" />
      <path d="M366.43,91.52h12.58" />
      <path d="M358.13,80.52s.56.89,2.58.89h11.9" />
      <path d="M360.84,94.88h0c1.56,0,2.82,1.27,2.82,2.82v.3h-5.65v-.3c0-1.56,1.27-2.82,2.82-2.82Z" transform="translate(721.69 192.88) rotate(180)" />
      <path d="M386.54,80.37l2.38,3.89c.46.75.66,1.61.56,2.47l-.95,8.15h-16.14" />
      <path d="M386.54,80.37s1.01-.87,2.55-1.09c1.54-.22,2.6-.06,2.79.53.23.72,1.26,2.3-1.33,2.38" />
      <path d="M372.04,74.31s8.93-.12,10.73.74c1.58.75,3.35,4.42,3.77,5.32" />
      <path d="M378.33,88.28s2.2-.12,5.19-.23c2.99-.12,2.42-2.03,2.42-2.03" />
      <path d="M378.33,91.52h-12.58" />
      <path d="M386.63,80.52s-.56.89-2.58.89h-11.9" />
      <path d="M381.09,94.88h5.65v.3c0,1.56-1.27,2.82-2.82,2.82h0c-1.56,0-2.82-1.27-2.82-2.82v-.3h0Z" />
    </g>
  ),
  eats: (
    <g transform="translate(35, 35) scale(1.4) translate(-653.6, -81.7)" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M649.18,85.45l-2.49-2.49-.96.96c-.66.66-1.74.64-2.42-.04l-7.75-7.75c-2.78-2.78-2.85-7.23-.15-9.93h0s14.02,14.02,14.02,14.02l2.9,2.9" />
      <path d="M655.18,85.98l9.64,9.64c.78.78.8,2.02.04,2.78s-2,.74-2.78-.04l-9.75-9.75" />
      <path d="M672.1,72.94l-9.67,9.67c-1.13,1.13-2.97,1.13-4.1,0l-16.91,16.91c-.73.73-1.91.73-2.64,0h0c-.73-.73-.73-1.91,0-2.64l16.91-16.91c-1.13-1.13-1.13-2.97,0-4.1l9.67-9.67" />
      <line x1="667.56" y1="68.39" x2="659.53" y2="76.42" />
      <line x1="669.82" y1="70.66" x2="661.79" y2="78.68" />
    </g>
  ),
  attractions: (
    <g transform="translate(35, 35) scale(1.4) translate(-931, -81.8)" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="937.26" cy="70.09" r="3.21" />
      <circle cx="924.32" cy="76.27" r="3.21" />
      <path d="M937.26,63.3s-7.16.45-7.16,7.46,7.16,11.74,7.16,11.74c0,0,6.95-4.37,6.95-12.2,0-7.03-6.95-7-6.95-7Z" />
      <path d="M913.5,86.82c-.27-1.22-.3-1.96-.3-3.26,0-8.81,6.42-16.12,14.84-17.5" />
      <path d="M946.34,74.75c1.49,2.6,2.34,5.6,2.34,8.81,0,1.6-.21,3.15-.61,4.63" />
      <path d="M932.77,90.34s4.64-4.96,5.88-4.92c1.78.06,8.17,6.05,8.17,6.05-2.78,6.15-8.69,9.83-15.88,9.83-7.62,0-14.12-4.8-16.63-11.55,0,0,6.73-7.26,8.44-7.25,1.07,0,1.55.13,4.78,3.33,3.22,3.2,12.59,12.16,12.59,12.16" />
    </g>
  ),
  blog: (
    <g transform="translate(50, 50) scale(1.45) translate(-73, -71)" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M49.9,87.54l4.34-8.68s-7.49-6.21-6.3-14.09c1.19-7.88,10.73-14.86,22.99-14.86s24.18,6.81,24.18,16.01-9.71,21.12-33.38,16.52c-5.45,2.21-11.83,5.11-11.83,5.11Z" />
      <path d="M75.35,83.96c3.93,2.21,10.41,2.89,14.55.9,5.45,2.21,11.83,5.11,11.83,5.11l-4.34-8.68s5.73-2.05,4.54-9.92c0,0-1.02-5.92-6.81-7.39" />
      <circle fill="currentColor" stroke="none" cx="62.56" cy="66.35" r="2.37" />
      <circle fill="currentColor" stroke="none" cx="72.97" cy="66.35" r="2.37" />
      <circle fill="currentColor" stroke="none" cx="83.39" cy="66.35" r="2.37" />
    </g>
  ),
  directory: (
    <g transform="translate(50, 50) scale(1.45) translate(-74, -72)" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <rect x="51.23" y="50.63" width="8.1" height="5.41" />
      <rect x="51.23" y="61.46" width="8.1" height="5.41" />
      <rect x="51.23" y="72.13" width="8.1" height="5.41" />
      <rect x="51.23" y="82.88" width="8.1" height="5.41" />
      <circle cx="80.6" cy="66.15" r="3.82" />
      <path d="M82.48,69.55s5.21,2.58,5.21,6.67c-3.14,0-4.95,0-4.95,0h-2.98s-3.39,0-6.53,0c0-4.09,5.21-6.67,5.21-6.67" />
      <path d="M55.28,88.74v5.18h38.45c2.54,0,2.54-2.54,2.54-2.54v-43.55c0-2.54-2.87-2.65-2.87-2.65h-38.12v4.85" />
      <line x1="64.07" y1="49.26" x2="64.07" y2="89.95" />
      <line x1="55.28" y1="56.04" x2="55.28" y2="61.46" />
      <line x1="55.28" y1="67.26" x2="55.28" y2="71.31" />
      <line x1="55.28" y1="78.66" x2="55.28" y2="82.71" />
    </g>
  ),
};

function ChipIcon({ k }: { k: string }) {
  return (
    <span className="chip-ic" aria-hidden="true">
      <svg viewBox={ICON_VIEWBOX[k]}>{CHIP_ICONS[k]}</svg>
    </span>
  );
}

const HOME_CSS = `
.cbl-home { background:#0A0A0A; color:#fff; font-family:${BODY}; -webkit-font-smoothing:antialiased; }
.cbl-home *,.cbl-home *::before,.cbl-home *::after { box-sizing:border-box; }
.cbl-home button { font-family:inherit; cursor:pointer; }
.cbl-home a { text-decoration:none; }

@keyframes cbl-pulse { 0%,100%{opacity:1;transform:scale(1);} 50%{opacity:.45;transform:scale(.85);} }
@keyframes cbl-reveal { from{opacity:0;transform:translateY(14px);} to{opacity:1;transform:translateY(0);} }

/* ── Hero band ── */
.cbl-home .hero {
  position:relative; overflow:hidden; background:#0A0A0A;
  padding:22px 48px 44px;
}
/* Map backdrop pinned to a fixed-height header strip so it reads exactly like
   the About / Explore heroes regardless of the (taller) two-column hero body.
   Rendered as its own layer (not .hero::before) so it can carry the light
   streams (src/styles/light-streams.css) while the map itself stays still. */
.cbl-home .hero-map {
  position:absolute; left:0; right:0; top:0; z-index:0; pointer-events:none;
  height:clamp(260px,30vw,360px); overflow:hidden;
  background:
    linear-gradient(180deg, rgba(10,10,10,.25) 0%, rgba(10,10,10,.55) 45%, rgba(10,10,10,.92) 90%, #0A0A0A 100%),
    url('${MAP_BG}') center top / cover no-repeat;
}
.cbl-home .hero-map-streaklayer { position:absolute; inset:0; }
.cbl-home .hero-inner { position:relative; z-index:1; max-width:1280px; margin:0 auto; }
.cbl-home .eyebrow {
  display:inline-flex; align-items:center; gap:10px;
  font-family:${MONO}; font-size:12px; letter-spacing:.14em;
  color:#fff; font-weight:700; text-transform:lowercase; margin-bottom:14px;
}
.cbl-home .eyebrow::before {
  content:''; width:8px; height:8px; border-radius:50%;
  background:${GOLD}; animation:cbl-pulse 2.4s ease-in-out infinite;
}

.cbl-home .hero-grid {
  display:grid; grid-template-columns:1.05fr .95fr; gap:44px; align-items:center;
}
.cbl-home .hero-copy { min-width:0; }
.cbl-home .hero-title {
  font-family:${DISPLAY}; font-weight:900; font-size:clamp(44px,5.2vw,76px);
  line-height:.96; letter-spacing:-.02em; text-transform:uppercase; margin:0 0 18px;
  color:#fff; transition:filter .5s, opacity .5s; text-wrap:balance;
}
/* Locked to three lines so the rotation never shifts the layout. */
.cbl-home .hero-title .ln { display:block; }
.cbl-home .hero-title .gold { color:${GOLD}; }
.cbl-home .hero-lede {
  font-size:16px; line-height:1.5; color:#B8B8B8; margin:0 0 24px;
  white-space:nowrap;
  transition:filter .5s, opacity .5s;
}
.cbl-home .hero-lede .cap-link { color:${GOLD}; }
.cbl-home .hero-lede .cap-link:hover { text-decoration:underline; }
/* Keep the arrow on the same line as its link text. */
.cbl-home .cap-link { white-space:nowrap; }
.cbl-home .hero-cat-pill { display:none; } /* mobile-only banner category pill */

.cbl-home .btn-primary {
  display:inline-flex; align-items:center; gap:10px;
  background:${GOLD}; color:#000; border:0;
  padding:15px 36px; border-radius:999px;
  font-family:${DISPLAY}; font-weight:900;
  font-size:14px; letter-spacing:.14em; text-transform:uppercase; transition:background .2s;
}
.cbl-home .btn-primary:hover { background:#DDB15F; }
.cbl-home .btn-ghost {
  display:inline-flex; align-items:center; gap:10px; margin-left:12px;
  background:transparent; color:#fff; border:1.5px solid rgba(255,255,255,.25);
  padding:15px 32px; border-radius:999px;
  font-family:${DISPLAY}; font-weight:900;
  font-size:14px; letter-spacing:.14em; text-transform:uppercase; transition:border-color .2s, color .2s;
}
.cbl-home .btn-ghost:hover { border-color:${GOLD}; color:${GOLD}; }

/* ── Talk to Buckee voice bar ── */
.cbl-home .talk-band { padding:18px 48px 0; }
.cbl-home .talk-wrap { position:relative; max-width:1280px; margin:0 auto; display:flex; flex-direction:column; gap:14px; }
.cbl-home .talk-row { display:flex; align-items:center; gap:20px; order:1; }
.cbl-home .tb-note { text-transform:none; letter-spacing:0; color:#B8B8B8; font-weight:400; }
.cbl-home .buckee-bubble { position:absolute; bottom:calc(100% + 12px); left:0; z-index:20; max-width:560px; background:#141414; border:1px solid rgba(201,151,66,.45); border-radius:18px 18px 18px 0; padding:16px 20px; box-shadow:0 18px 44px rgba(0,0,0,.55); animation:cbl-bubble-pop .26s cubic-bezier(.2,.9,.3,1.25) both; }
.cbl-home .buckee-bubble::after { content:''; position:absolute; bottom:-9px; left:30px; width:18px; height:18px; background:#141414; border-right:1px solid rgba(201,151,66,.45); border-bottom:1px solid rgba(201,151,66,.45); transform:rotate(45deg); }
.cbl-home .bubble-eyebrow { font-family:${MONO}; font-size:11px; letter-spacing:.18em; text-transform:uppercase; color:${GOLD}; margin-bottom:6px; }
.cbl-home .bubble-text { font-size:16px; line-height:1.45; color:#EAEAEA; margin-bottom:12px; }
.cbl-home .bubble-chips { display:flex; flex-wrap:wrap; gap:8px; }
.cbl-home .bubble-chips button { background:rgba(201,151,66,.10); border:1px solid rgba(201,151,66,.4); color:#F0D9A8; border-radius:999px; padding:7px 14px; font-family:${DISPLAY}; font-weight:700; font-size:13px; cursor:pointer; transition:background .2s, color .2s, border-color .2s; }
.cbl-home .bubble-chips button:hover { background:${GOLD}; color:#000; border-color:${GOLD}; }
@keyframes cbl-bubble-pop { 0% { opacity:0; transform:translateY(8px) scale(.96); } 100% { opacity:1; transform:translateY(0) scale(1); } }
@media (max-width:1000px) { .cbl-home .buckee-bubble { max-width:none; right:0; } }
.cbl-home .talk-buckee { width:100px; height:100px; flex-shrink:0; object-fit:contain; filter:drop-shadow(0 10px 22px rgba(0,0,0,.5)); }
.cbl-home .talk-card { flex:1; min-width:0; display:flex; align-items:center; gap:20px; background:linear-gradient(180deg, rgba(201,151,66,.10) 0%, #141414 100%); border:1px solid rgba(201,151,66,.35); border-radius:18px 0 18px 0; padding:16px 22px; }
.cbl-home .mic-btn { flex-shrink:0; width:64px; height:64px; border-radius:50%; border:0; background:${GOLD}; color:#000; display:grid; place-items:center; box-shadow:0 0 0 6px rgba(201,151,66,.12); transition:transform .2s, background .2s; text-decoration:none; }
.cbl-home .mic-btn:hover { transform:scale(1.05); background:#DDB15F; }
.cbl-home .mic-btn svg { width:24px; height:24px; }
/* Promo copy + CTA now live INSIDE the one horizontal card (between mic and language chips) */
.cbl-home .talk-promo { flex:1; min-width:0; display:flex; flex-direction:column; align-items:flex-start; gap:12px; }
.cbl-home .promo-text { font-size:16px; line-height:1.42; color:#EAEAEA; }
.cbl-home .talk-promo .buckee-cta { display:inline-flex; align-items:center; gap:6px; }
.cbl-home .talk-text { flex:1; min-width:0; }
.cbl-home .talk-eyebrow { font-family:${MONO}; font-size:12px; letter-spacing:.18em; text-transform:uppercase; color:${GOLD}; margin-bottom:4px; }
.cbl-home .talk-lede { font-size:18px; line-height:1.3; color:#E8E8E8; }
.cbl-home .lang-chips { display:flex; gap:8px; flex-shrink:0; }
.cbl-home .lang-chip { min-width:48px; padding:8px 12px; border-radius:10px; cursor:pointer; font-family:${DISPLAY}; font-weight:800; font-size:14px; letter-spacing:.08em; background:transparent; border:1px solid rgba(255,255,255,.18); color:#888; transition:all .2s; }
.cbl-home .lang-chip:hover { border-color:rgba(201,151,66,.5); color:#fff; }
.cbl-home .lang-chip.active { background:${GOLD}; border-color:${GOLD}; color:#000; }

/* ── Talk to Buckee: teaser chat panel ── */
.cbl-home .buckee-chat {
  order:2; position:static; z-index:20; max-width:560px;
  background:#141414; border:1px solid rgba(201,151,66,.45); border-radius:0 18px 18px 18px;
  padding:12px 14px; box-shadow:0 18px 44px rgba(0,0,0,.55);
  display:flex; flex-direction:column; gap:10px;
  animation:cbl-bubble-pop .26s cubic-bezier(.2,.9,.3,1.25) both;
}
.cbl-home .buckee-chat-head { display:none; align-items:center; justify-content:space-between; } /* redundant on desktop (bar carries the label); re-shown on mobile */
.cbl-home .buckee-chat-close { background:transparent; border:0; color:#888; cursor:pointer; font-size:13px; line-height:1; padding:2px 4px; }
.cbl-home .buckee-chat-close:hover { color:#fff; }
.cbl-home .buckee-chat-scroll { display:flex; flex-direction:column; gap:8px; max-height:280px; overflow-y:auto; padding-right:4px; }
.cbl-home .bmsg { max-width:86%; padding:9px 13px; border-radius:14px; font-size:14px; line-height:1.4; word-wrap:break-word; }
.cbl-home .bmsg.buckee { align-self:flex-start; background:rgba(201,151,66,.12); border:1px solid rgba(201,151,66,.25); color:#EDEDED; border-bottom-left-radius:4px; }
.cbl-home .bmsg.me { align-self:flex-end; background:${GOLD}; color:#111; font-weight:600; border-bottom-right-radius:4px; }
.cbl-home .bmsg.typing { display:inline-flex; gap:4px; align-items:center; }
.cbl-home .bmsg.typing span { width:6px; height:6px; border-radius:50%; background:${GOLD}; opacity:.5; animation:cbl-typing 1s infinite; }
.cbl-home .bmsg.typing span:nth-child(2){ animation-delay:.15s; }
.cbl-home .bmsg.typing span:nth-child(3){ animation-delay:.3s; }
@keyframes cbl-typing { 0%,100%{ opacity:.3; transform:translateY(0);} 50%{ opacity:1; transform:translateY(-3px);} }
.cbl-home .buckee-input { display:flex; gap:8px; }
.cbl-home .buckee-input input { flex:1; min-width:0; background:#0A0A0A; border:1px solid rgba(255,255,255,.15); border-radius:999px; padding:10px 16px; color:#fff; font-size:14px; outline:none; }
.cbl-home .buckee-input input:focus { border-color:${GOLD}; }
.cbl-home .buckee-send { flex-shrink:0; width:40px; height:40px; border-radius:50%; border:0; background:${GOLD}; color:#111; font-size:18px; font-weight:900; cursor:pointer; }
.cbl-home .buckee-send:disabled { opacity:.4; cursor:default; }
.cbl-home .buckee-gate { display:flex; flex-direction:column; gap:10px; align-items:flex-start; }
.cbl-home .buckee-gate-text { font-size:14px; color:#EDEDED; }
.cbl-home .buckee-cta-row { display:flex; padding-top:2px; }
.cbl-home .buckee-cta { display:inline-flex; align-items:center; gap:6px; }
.cbl-home .mic-btn.listening { animation:cbl-mic-pulse 1.2s ease-in-out infinite; }
@keyframes cbl-mic-pulse { 0%,100%{ box-shadow:0 0 0 6px rgba(201,151,66,.12);} 50%{ box-shadow:0 0 0 13px rgba(201,151,66,.22);} }
/* Buckee walk-in + idle bob (triggered when the bar scrolls into view) */
.cbl-home .talk-buckee-wrap { display:inline-flex; opacity:0; }
.cbl-home .talk-band.talk-in .talk-buckee-wrap { animation:cbl-buckee-in .85s cubic-bezier(.2,.85,.3,1) forwards; }
.cbl-home .talk-band.talk-in .talk-buckee { animation:cbl-buckee-bob 3.4s ease-in-out .95s infinite; }
@keyframes cbl-buckee-in {
  0%   { transform:translateX(-60px); opacity:0; }
  30%  { transform:translateX(-30px) translateY(-6px); opacity:1; }
  55%  { transform:translateX(-14px) translateY(0); }
  78%  { transform:translateX(-4px) translateY(-4px); }
  100% { transform:translateX(0) translateY(0); opacity:1; }
}
@keyframes cbl-buckee-bob { 0%,100% { transform:translateY(0) rotate(0deg); } 50% { transform:translateY(-6px) rotate(-2.5deg); } }
@media (prefers-reduced-motion: reduce) {
  .cbl-home .talk-buckee-wrap { opacity:1 !important; animation:none !important; }
  .cbl-home .talk-band.talk-in .talk-buckee { animation:none !important; }
}
@media (max-width:1000px) {
  /* Phones: Buckee moves INSIDE the card instead of floating above it (Keith's
     mockup). Rather than re-nesting the DOM — which would change the desktop
     layout, where he deliberately stands OUTSIDE the card and walks in — the ROW
     itself takes the card's border and background on mobile, and .talk-card goes
     transparent inside it. Same markup, one bordered unit on phones, desktop
     untouched. Also reclaims ~90px of height, which is what keeps the greeting
     and the CTA above the fold. */
  .cbl-home section.band.talk-band { padding:2px 20px 16px; } /* beat the generic section.band 48px */
  .cbl-home .talk-wrap { display:flex; flex-direction:column; }
  /* Proportions read off Keith's mockup (iPhone @3x, so /3 for CSS px):
     Buckee ~92, mic ~64, chips 2x2 at ~44 wide, greeting ~17px centered, and a
     full-width pill CTA. The top line is spread rather than centered — Buckee
     hard left, chips hard right, mic between them. */
  .cbl-home .talk-row {
    order:1; display:flex; flex-direction:row; flex-wrap:wrap; align-items:center;
    /* Centred as ONE tight cluster. space-between pushed Buckee, the mic and the
       chips to opposite edges and they read as three unrelated things. */
    justify-content:center; gap:14px 16px; width:100%;
    background:linear-gradient(180deg, rgba(201,151,66,.10) 0%, #141414 100%);
    border:1px solid rgba(201,151,66,.35); border-radius:18px 0 18px 0; padding:16px;
  }
  .cbl-home .talk-buckee { width:92px; height:92px; }
  .cbl-home .talk-buckee-wrap { order:0; align-self:center; flex-shrink:0; }
  /* display:contents dissolves the inner card so the mic, chips and greeting
     become direct flex children of the row, sitting in ONE wrapping context
     alongside Buckee. That is what puts him on the mic's line and lets the
     greeting span the full width UNDERNEATH him, as in the mockup — without
     re-nesting the DOM and disturbing the desktop layout, where Buckee stands
     outside the card and walks in. */
  .cbl-home .talk-card { display:contents; }
  .cbl-home .talk-card .mic-btn { order:1; width:64px; height:64px; }
  .cbl-home .talk-card .mic-btn svg { width:28px; height:28px; }
  /* Capped width is what forces the 2x2 chip grid in the mockup instead of a
     single cramped row of four. */
  .cbl-home .talk-card .lang-chips { order:2; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:6px; max-width:98px; }
  .cbl-home .talk-card .lang-chip { flex:none; min-width:46px; padding:7px 0; font-size:13px; letter-spacing:.04em; border-radius:8px; text-align:center; }
  .cbl-home .talk-card .talk-promo { order:3; flex-basis:100%; align-items:center; gap:14px; }
  /* 15px + the trimmed copy is what holds every language to TWO lines at 390px.
     Raising either one pushes English back onto a third line. */
  .cbl-home .talk-card .promo-text { text-align:center; font-size:15px; line-height:1.45; }
  .cbl-home .talk-card .buckee-cta { width:100%; justify-content:center; padding:14px 20px; font-size:14px; }
}

/* ── Meet the Buckee Family teaser ── */
.cbl-home .family-band-inner { display:flex; align-items:center; gap:48px; }
.cbl-home .family-copy { flex:1; }
.cbl-home .family-copy .btn-primary { margin-top:6px; }
.cbl-home .family-figs { flex:0 0 auto; display:flex; align-items:flex-end; justify-content:flex-end; }
.cbl-home .family-figs img {
  height:220px; width:auto; display:block;
  filter:drop-shadow(0 16px 28px rgba(0,0,0,.55));
}
.cbl-home .family-figs img:not(:first-child) { margin-left:-14px; }
@media (max-width:1000px) {
  .cbl-home .family-band-inner { flex-direction:column; align-items:flex-start; gap:20px; }
  .cbl-home .family-figs { align-self:center; }
  .cbl-home .family-figs img { height:150px; }
}

/* ── Agent Connect teaser (→ /agent-connect) ── */
.cbl-home .agent-band { background:linear-gradient(180deg,#0A0A0A,#0F0C05); border-bottom:1px solid rgba(201,151,66,.18); }
.cbl-home .agent-inner { display:grid; grid-template-columns:1.1fr .9fr; gap:48px; align-items:center; }
.cbl-home .agent-copy .btn-primary { margin-top:6px; }
.cbl-home .agent-asks { display:flex; flex-direction:column; gap:12px; }
.cbl-home .agent-ask {
  background:#141414; border:1px solid #262626; border-radius:18px 0 18px 0; padding:16px 20px;
  font-family:${DISPLAY}; font-weight:800; font-size:19px; line-height:1.2; color:#fff;
}
.cbl-home .agent-ask small { display:block; margin-bottom:6px; font-family:${MONO}; font-weight:400; font-size:11px; letter-spacing:.16em; text-transform:uppercase; color:${GOLD}; }
.cbl-home .agent-url { margin-top:14px; font-family:${MONO}; font-size:13px; color:#8a8a8a; overflow-wrap:anywhere; }
.cbl-home .agent-url b { color:${GOLD}; font-weight:600; }
@media (max-width:1000px) {
  .cbl-home .agent-inner { grid-template-columns:1fr; gap:28px; }
}

/* ── Hero media (rotating) ── */
.cbl-home .hero-media {
  position:relative; border-radius:18px 0 18px 0; overflow:hidden;
  border:1px solid rgba(255,255,255,.08); background:#141414;
  aspect-ratio:4/3;
}
.cbl-home .hero-media .frame { position:absolute; inset:0; display:flex; flex-direction:column; transition:filter .5s, opacity .5s; }
.cbl-home .hero-media img { flex:1; width:100%; height:100%; object-fit:cover; display:block; min-height:0; }
.cbl-home .hero-media .cap {
  flex-shrink:0; background:rgba(10,10,10,.92); padding:12px 18px;
  font-size:13px; line-height:1.35; color:#D8D8D8; font-weight:600;
}
.cbl-home .hero-media .cap .cap-link { color:${GOLD}; }
.cbl-home .hero-media .cap .cap-link:hover { text-decoration:underline; }

/* ── Category / link chips ── */
.cbl-home .chip-row {
  margin-top:30px; display:flex; flex-wrap:wrap; gap:14px;
}
.cbl-home .chip {
  display:inline-flex; align-items:center; gap:12px;
  padding:7px 22px 7px 16px; border-radius:999px;
  border:1.5px solid rgba(255,255,255,.22); background:transparent;
  color:#fff; font-family:${DISPLAY}; font-weight:800;
  font-size:12px; letter-spacing:.1em; text-transform:uppercase;
  transition:border-color .25s, color .25s, background .25s;
}
.cbl-home .chip-ic {
  width:38px; height:38px; flex-shrink:0;
  display:inline-flex; align-items:center; justify-content:center;
}
.cbl-home .chip-ic svg { width:100%; height:100%; display:block; }
.cbl-home .chip:hover { border-color:${GOLD}; color:${GOLD}; }
.cbl-home .chip.active { border-color:${GOLD}; color:${GOLD}; background:rgba(201,151,66,.1); }
/* Mobile-only big icon row (rendered under the hero image); hidden on desktop */
.cbl-home .mobile-icon-row { display:none; }

/* ── Section frame ── */
.cbl-home section.band { padding:64px 48px; }
.cbl-home .band-inner { max-width:1280px; margin:0 auto; }
.cbl-home .section-eyebrow {
  font-family:${MONO}; font-size:12px; color:${GOLD};
  letter-spacing:.18em; text-transform:uppercase;
  display:inline-flex; align-items:center; gap:10px; margin-bottom:12px;
}
.cbl-home .section-eyebrow::before { content:''; width:28px; height:1px; background:${GOLD}; }
.cbl-home .section-h2 {
  font-family:${DISPLAY}; font-weight:900;
  font-size:clamp(38px,4.4vw,60px); line-height:.95;
  letter-spacing:-.01em; text-transform:uppercase; margin:0 0 8px;
}
.cbl-home .section-h2 .it {
  font-family:${ITALIC}; font-style:italic;
  color:${GOLD}; font-weight:600; text-transform:none;
  font-size:.6em; margin-left:8px;
}
.cbl-home .section-lede { color:#B0B0B0; font-size:15px; line-height:1.55; max-width:62ch; margin:0 0 28px; }

/* ── App showcase band ── */
.cbl-home .app-band {
  background:
    radial-gradient(ellipse at 80% 0%, rgba(201,151,66,.1), transparent 55%),
    linear-gradient(180deg, #0F0F0F 0%, #0A0A0A 100%);
  border-bottom:1px solid rgba(201,151,66,.18);
}
.cbl-home .app-grid { display:grid; grid-template-columns:1fr 1fr; gap:48px; align-items:center; }
.cbl-home .app-features { list-style:none; margin:24px 0 28px; padding:0; display:flex; flex-direction:column; gap:18px; }
.cbl-home .app-features li { position:relative; padding-left:26px; }
.cbl-home .app-features li::before { content:''; position:absolute; left:0; top:9px; width:14px; height:1.5px; background:${GOLD}; }
.cbl-home .app-features h4 { font-family:${DISPLAY}; font-weight:900; font-size:18px; text-transform:uppercase; letter-spacing:-.005em; margin:0 0 3px; }
.cbl-home .app-features p { color:#A8A8A8; font-size:14px; line-height:1.5; margin:0; }
.cbl-home .app-actions { display:flex; align-items:center; gap:24px; flex-wrap:wrap; margin-top:28px; }
.cbl-home .app-url { display:inline-block; font-family:${MONO}; font-size:13px; letter-spacing:.06em; color:#8a8a8a; }
.cbl-home .app-url b { color:${GOLD}; font-weight:600; }
/* Apple's own artwork: at least 40px tall, never recolored, nothing layered over it. */
.cbl-home .app-badge { display:inline-block; line-height:0; text-decoration:none; }
.cbl-home .app-badge img { height:52px; width:auto; display:block; }
.cbl-home .app-badge:focus-visible { outline:2px solid ${GOLD}; outline-offset:4px; border-radius:8px; }
.cbl-home .app-how { font-size:14px; color:${GOLD}; text-decoration:none; font-weight:600; white-space:nowrap; }
.cbl-home .app-how:hover { text-decoration:underline; }
.cbl-home .app-note { margin-top:14px; font-size:13px; color:#8a8a8a; }

/* Real Rider Dashboard, cropped from the 1.0 App Store panel (1000x1964 RGBA,
   57px rounded corners masked to transparent) and shown at roughly a third of
   its pixel width so it stays crisp on retina screens. Transparent corners sit
   flush on the black band; drop-shadow lifts it off. Replaced the July mockup,
   which showed invented riders and a placeholder tab label. The QR in the shot
   was repointed to https://citybucketlist.com so the homepage does not funnel
   every scan into one driver's client list (Keith's call, same as the App Store
   panels). Regenerate with the same crop if the dashboard is re-shot. */
.cbl-home .device-wrap { display:flex; justify-content:center; }
.cbl-home .app-phone {
  width:min(100%, 420px); height:auto; display:block;
  filter:drop-shadow(0 30px 60px rgba(0,0,0,.6));
  animation:cbl-reveal .6s cubic-bezier(.2,.8,.2,1) both;
}
/* ── Explore-more cards (Blog + Directory) ── */
.cbl-home .more-grid { display:grid; grid-template-columns:1fr 1fr; gap:20px; }
.cbl-home .more-card {
  position:relative; overflow:hidden; min-height:340px;
  border:1px solid rgba(255,255,255,.08); border-radius:18px 0 18px 0;
  display:flex; flex-direction:column;
  transition:transform .3s, border-color .3s;
  animation:cbl-reveal .6s cubic-bezier(.2,.8,.2,1) both;
}
.cbl-home .more-card:hover { transform:translateY(-4px); border-color:rgba(201,151,66,.45); }
.cbl-home .more-card:hover img { transform:scale(1.04); }
.cbl-home .more-card img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; transition:transform .4s ease; }
.cbl-home .more-card .overlay {
  position:absolute; inset:0; z-index:1; padding:26px 28px;
  background:linear-gradient(180deg, rgba(10,10,10,0) 0%, rgba(10,10,10,.45) 40%, rgba(10,10,10,.95) 100%);
  display:flex; flex-direction:column; justify-content:flex-end;
}
.cbl-home .more-card .tag { font-family:${MONO}; font-size:10px; letter-spacing:.16em; text-transform:uppercase; color:${GOLD}; text-shadow:0 1px 2px rgba(0,0,0,0.6); }
.cbl-home .more-card h3 { font-family:${DISPLAY}; font-weight:900; font-size:28px; line-height:1; text-transform:uppercase; letter-spacing:-.005em; margin:6px 0 6px; text-shadow:0 2px 4px rgba(0,0,0,0.7); }
.cbl-home .more-card p { color:#C0C0C0; font-size:13px; line-height:1.5; margin:0 0 12px; text-shadow:0 1px 2px rgba(0,0,0,0.6); }
.cbl-home .more-card .go { display:inline-flex; align-items:center; gap:8px; color:${GOLD}; font-family:${DISPLAY}; font-weight:800; font-size:12px; letter-spacing:.12em; text-transform:uppercase; text-shadow:0 1px 2px rgba(0,0,0,0.6); }

/* ── Final CTA band ── */
.cbl-home .cta-band {
  background:
    radial-gradient(ellipse at 50% 0%, rgba(201,151,66,.16), transparent 60%),
    linear-gradient(180deg, #0F0F0F 0%, #0A0A0A 100%);
  border-top:1px solid rgba(201,151,66,.18);
  text-align:center;
}
.cbl-home .cta-band h2 {
  font-family:${DISPLAY}; font-weight:900;
  font-size:clamp(34px,4vw,56px); line-height:.98;
  letter-spacing:-.01em; text-transform:uppercase; margin:0 0 10px;
}
.cbl-home .cta-band h2 .it { font-family:${ITALIC}; font-style:italic; color:${GOLD}; font-weight:600; text-transform:none; font-size:.6em; margin-left:8px; }
.cbl-home .cta-band p { color:#B0B0B0; font-size:16px; line-height:1.6; max-width:54ch; margin:0 auto 24px; }

/* ── Responsive ── */
@media (max-width:1000px){
  .cbl-home .hero { padding:2px 20px 6px; }
  .cbl-home section.band { padding:48px 22px; }
  .cbl-home .hero-grid { grid-template-columns:1fr; gap:6px; }
  .cbl-home .hero-lede { white-space:normal; font-size:13.5px; margin-bottom:6px; }
  /* Stack order: image → big icon row → copy (title/lede/CTAs/labeled pills) */
  .cbl-home .hero-media { order:1; aspect-ratio:auto; height:clamp(56px,10vh,78px); }
  .cbl-home .mobile-icon-row { order:2; }
  .cbl-home .hero-copy { order:3; text-align:center; } /* center title, lede, CTAs on mobile */
  /* The eyebrow lives OUTSIDE .hero-copy, so it kept hugging the left edge while
     everything under it was already centred. It's inline-flex (dot + text), so
     centring needs flex on the element itself, not text-align on a parent. */
  .cbl-home .eyebrow { display:flex; justify-content:center; }
  .cbl-home .hero-media .cap { display:none; } /* caption already shown in the lede */
  /* Large centered title: three consistent lines (one phrase per line) via base .ln{display:block} */
  .cbl-home .hero-title { font-size:clamp(29px,6.7vw,42px); margin-bottom:4px; text-align:center; line-height:1.02; }
  /* Two-line headline on mobile: drop the 3rd phrase, make the 2nd line orange. */
  .cbl-home .hero-title .ln.gold { display:none; }
  .cbl-home .hero-title .ln:nth-of-type(2) { color:${GOLD}; }
  .cbl-home .btn-primary { padding:10px 24px; font-size:13px; }
  .cbl-home .btn-ghost { padding:10px 22px; font-size:13px; margin-left:10px; }
  /* Big icon-only row hugging the image (like the live site) */
  .cbl-home .mobile-icon-row { display:flex; flex-wrap:nowrap; justify-content:space-between; align-items:center; gap:8px; margin:0 0 2px; }
  .cbl-home .micon { flex:0 0 auto; display:inline-flex; color:#fff; font-size:0; transition:color .25s; }
  .cbl-home .micon.active { color:${GOLD}; }
  .cbl-home .micon .chip-ic { width:34px; height:34px; }
  /* The 6-button category grid is redundant on mobile — the icon row above covers
     categories. Each rotating slide instead carries one contextual category pill. */
  .cbl-home .chip-row { display:none; }
  .cbl-home .hero-lede .cap-link { display:none; } /* action link replaced by the category pill */
  .cbl-home .hero-cat-pill {
    display:inline-flex; align-items:center; margin-left:8px; vertical-align:middle;
    padding:5px 15px; border-radius:999px; border:1px solid ${GOLD}; color:${GOLD};
    font-family:${DISPLAY}; font-weight:800; font-size:12px; letter-spacing:.08em; text-transform:uppercase;
  }
  .cbl-home .app-grid { grid-template-columns:1fr; gap:32px; }
  .cbl-home .app-grid .device-wrap { order:-1; }
  .cbl-home .app-phone { width:min(74vw, 360px); }
  .cbl-home .more-grid { grid-template-columns:1fr; }
}
@media (max-width:640px){
  .cbl-home .eyebrow { margin-bottom:3px; font-size:11px; }
  .cbl-home .hero-media { height:clamp(110px,20vh,160px); }
  .cbl-home .hero-title { font-size:clamp(34px,10vw,46px); }
  .cbl-home .hero-lede { margin-bottom:10px; }
  /* Tighten CTAs so both stay on one row on small phones */
  .cbl-home .btn-primary { padding:11px 18px; font-size:12px; }
  .cbl-home .btn-ghost { padding:11px 16px; font-size:12px; margin-left:8px; }
  .cbl-home .mobile-icon-row { margin:2px 0 6px; }
  .cbl-home .micon .chip-ic { width:34px; height:34px; }
  .cbl-home .chip-row { margin-top:18px; gap:8px; }
  .cbl-home .chip { padding:10px 10px; font-size:11px; gap:0; letter-spacing:.03em; }
}
`;

export function Home() {
  const { session } = useAuth();
  const [current, setCurrent] = useState(0);
  const [fading, setFading] = useState(false);
  const [paused, setPaused] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [talkLang, setTalkLang] = useState('EN');
  const talkRef = useRef<HTMLElement>(null);
  const [buckeeIn, setBuckeeIn] = useState(false);
  useEffect(() => {
    const el = talkRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) { setBuckeeIn(true); obs.disconnect(); } },
      { threshold: 0.4 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  // ── Meet Buckee: signup-first teaser (NO public chat) ──
  // The marketing site deliberately has no live chat: a public, unauthenticated AI
  // endpoint would be an abuse/cost vector. Buckee greets and invites a free signup;
  // the real, ongoing chat lives inside the app, behind auth.
  const BUCKEE_GREETING: Record<string, string> = {
    // Trimmed to land on TWO lines on a phone. "Meet me there" was doing the
    // CTA's job (the button right below says "Join free to meet Buckee"), and
    // the em-dash pairs went with it — they read as filler here and Keith wants
    // fewer of them in outward copy.
    EN: "Hi, I'm Buckee, your AI Concierge 👋 Trip planning, rides and reservations in the app.",
    ES: 'Hola, soy Buckee, tu concierge de IA 👋 Viajes, traslados y reservas en la app.',
    FR: 'Salut, je suis Buckee, votre concierge IA 👋 Voyages, trajets et réservations dans l’appli.',
    PT: 'Oi, sou o Buckee, seu concierge de IA 👋 Viagens, corridas e reservas no app.',
  };
  // Names the DESTINATION rather than repeating the signup. The hero button
  // right above this card is already "Join Now for Free", and having both shout
  // "free/join" made the pair read as one message said twice (Keith's call).
  const BUCKEE_CTA: Record<string, string> = {
    EN: 'Meet Buckee in the app',
    ES: 'Conoce a Buckee en la app',
    FR: 'Rencontrez Buckee dans l’appli',
    PT: 'Conheça o Buckee no app',
  };



  useEffect(() => {
    if (paused) return;
    const interval = setInterval(() => {
      setFading(true);
      setTimeout(() => {
        setCurrent((prev) => (prev + 1) % SLIDES.length);
        setFading(false);
      }, 300);
    }, 4000);
    return () => clearInterval(interval);
  }, [paused]);

  const goTo = (index: number) => {
    if (index === current) return;
    setFading(true);
    setTimeout(() => {
      setCurrent(index);
      setFading(false);
    }, 300);
  };

  const slide = SLIDES[current];
  const fadeStyle = { filter: fading ? 'blur(8px)' : 'blur(0px)', opacity: fading ? 0.4 : 1 };

  return (
    <main className="cbl-home">
      <style>{HOME_CSS}</style>

      {/* ── Hero (rotating showcase) ── */}
      <section className="hero">
        {/* still map strip + light streams (see light-streams.css); kept as its own
            layer so the two-column dashboard hero body is unaffected */}
        <div className="hero-map cbl-light-streams" aria-hidden="true">
          <div className="hero-map-streaklayer" />
        </div>
        <div className="hero-inner">
          <h1 className="sr-only">City Bucket List: live like a local in Pittsburgh and every city you visit</h1>
          <div className="eyebrow">what's on your bucket list?</div>
          <div className="hero-grid">
            <div className="hero-copy">
              {/* The rotating headline is a styled paragraph, not the page heading:
                  search engines read the h1 below as what this page is about, and
                  "Need a ride? Arrive safe." named neither City Bucket List nor
                  Pittsburgh (SEO audit, Nov 2026). Looks exactly as before. */}
              <p className="hero-title" style={fadeStyle}>
                {slide.headline}
              </p>
              <p className="hero-lede" style={fadeStyle}>
                {slide.caption}
                {SLIDE_CAT[slide.key] && (
                  <Link className="hero-cat-pill" to={SLIDE_CAT[slide.key].to}>
                    {SLIDE_CAT[slide.key].label}
                  </Link>
                )}
              </p>
              {/* Signed-in members get NO hero button. "Explore Directory" was
                  redundant for someone already in (the nav, the avatar menu and
                  the category rail all reach it) and it cost a button's worth of
                  height on phones, pushing Buckee below the fold. Signed-out
                  visitors still get the join/sign-in pair, which is the whole
                  job of the hero for them. */}
              {!session && (
                <>
                  <button className="btn-primary" onClick={() => setJoinOpen(true)}>
                    Join Now for Free
                  </button>
                  <Link className="btn-ghost" to="/login">
                    Sign In
                  </Link>
                </>
              )}

              {/* Category + link chips, highlighting in sync with the rotation */}
              <div
                className="chip-row"
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
              >
                {CATEGORIES.map((c, i) => (
                  <Link
                    key={c.key}
                    to={c.to}
                    className={'chip' + (current === i ? ' active' : '')}
                    onMouseEnter={() => goTo(i)}
                  >
                    <ChipIcon k={c.key} />
                    {c.label}
                  </Link>
                ))}
                <Link to="/blog" className={'chip' + (current === 4 ? ' active' : '')} onMouseEnter={() => goTo(4)}>
                  <ChipIcon k="blog" />
                  CBL Blog
                </Link>
                <Link
                  to="/directory"
                  className={'chip' + (current === 5 ? ' active' : '')}
                  onMouseEnter={() => goTo(5)}
                >
                  <ChipIcon k="directory" />
                  Directory
                </Link>
              </div>
            </div>

            <div
              className="hero-media"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
              <div className="frame" style={fadeStyle}>
                <img
                  src={slide.image.src}
                  srcSet={slide.image.srcSet}
                  sizes={HERO_SIZES}
                  alt={slide.alt}
                  width={640}
                  height={480}
                  // The first slide is the phone's main image: fetch it first.
                  fetchPriority={current === 0 ? 'high' : 'auto'}
                  decoding="async"
                  style={{ objectPosition: slide.imgPos ?? 'center' }}
                />
                <div className="cap">{slide.caption}</div>
              </div>
            </div>

            {/* Mobile-only: big icon row directly under the hero image (labels hidden via CSS) */}
            <div className="mobile-icon-row">
              {CATEGORIES.map((c, i) => (
                <Link
                  key={c.key}
                  to={c.to}
                  className={'micon' + (current === i ? ' active' : '')}
                  onMouseEnter={() => goTo(i)}
                >
                  <ChipIcon k={c.key} />
                  {c.label}
                </Link>
              ))}
              <Link to="/blog" className={'micon' + (current === 4 ? ' active' : '')} onMouseEnter={() => goTo(4)}>
                <ChipIcon k="blog" />
                CBL Blog
              </Link>
              <Link
                to="/directory"
                className={'micon' + (current === 5 ? ' active' : '')}
                onMouseEnter={() => goTo(5)}
              >
                <ChipIcon k="directory" />
                Directory
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Meet Buckee (signup-first promo — one horizontal block) ── */}
      <section ref={talkRef} className={'band talk-band' + (buckeeIn ? ' talk-in' : '')}>
        <div className="talk-wrap">
          <div className="talk-row">
          <span className="talk-buckee-wrap">
            <img className="talk-buckee" src={buckeeImage} alt="Buckee, the CityBucketList concierge" width={100} height={100} loading="lazy" decoding="async" />
          </span>
          <div className="talk-card">
            <a className="mic-btn" aria-label="Meet Buckee in the app" href={APP_URL}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="2.5" width="6" height="11" rx="3" fill="currentColor" stroke="none" />
                <path d="M5 11a7 7 0 0 0 14 0" />
                <line x1="12" y1="18" x2="12" y2="22" />
                <line x1="8.5" y1="22" x2="15.5" y2="22" />
              </svg>
            </a>
            <div className="talk-promo">
              <div className="promo-text">{BUCKEE_GREETING[talkLang]}</div>
              <a className="btn-primary buckee-cta" href={APP_URL}>{BUCKEE_CTA[talkLang]} →</a>
            </div>
            <div className="lang-chips">
              {['EN', 'ES', 'FR', 'PT'].map((l) => (
                <button
                  key={l}
                  className={'lang-chip' + (talkLang === l ? ' active' : '')}
                  onClick={() => setTalkLang(l)}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* ── Meet the Buckee Family (teaser → /meet-buckee) ── */}
      <section className="band family-band">
        <div className="band-inner family-band-inner">
          <div className="family-copy">
            <div className="section-eyebrow">the buckee family</div>
            <h2 className="section-h2">
              Meet <span className="it">Buckee, Citty &amp; Listy</span>
            </h2>
            <p className="section-lede">
              Your City Bucket List concierge crew. Buckee greets and guides, Citty hosts the food,
              stays and good times, and Listy fetches your rides, tickets and reservations.
            </p>
            <Link className="btn-primary" to="/meet-buckee">
              Meet the family →
            </Link>
          </div>
          <div className="family-figs">
            <img src={buckeeServerImg} alt="Buckee" width={194} height={220} loading="lazy" decoding="async" />
            <img src={cittyImage} alt="Citty" width={186} height={220} loading="lazy" decoding="async" />
            <img src={listyImage} alt="Listy" width={194} height={220} loading="lazy" decoding="async" />
          </div>
        </div>
      </section>

      {/* ── Check out our app (Buckee lives inside the dashboard) ── */}
      <section className="band app-band">
        <div className="band-inner app-grid">
          <div>
            <div className="section-eyebrow">your city, one app</div>
            <h2 className="section-h2">
              Get the CBL <span className="it">app</span>
            </h2>
            <p className="section-lede">
              Rides with a driver you know, Buckee to plan the rest, and your referral code, all in
              one app. It is on the App Store and Google Play now, and the same account works in
              your browser.
            </p>
            <ul className="app-features">
              {APP_FEATURES.map((f) => (
                <li key={f.t}>
                  <h4>{f.t}</h4>
                  <p>{f.d}</p>
                </li>
              ))}
            </ul>
            {/* App Store first, the web app as the alternate (Keith, 2026-09-19).
                The old gold "Launch the App" button sent everyone to the web version
                even though 1.0 is live on the store. */}
            <div className="app-actions">
              <a
                className="app-badge"
                href="https://apps.apple.com/us/app/citybucketlist/id6809569228"
                target="_blank"
                rel="noopener noreferrer"
              >
                <img src={appStoreBadge} alt="Download CityBucketList on the App Store" />
              </a>
              {/* Google Play beside the App Store badge, same height (Keith, Oct 26 2026). */}
              <a
                className="app-badge"
                href="https://play.google.com/store/apps/details?id=com.citybucketlist.app"
                target="_blank"
                rel="noopener noreferrer"
              >
                <img src={googlePlayBadge} alt="Get CityBucketList on Google Play" />
              </a>
              <a className="app-url" href={APP_URL} target="_blank" rel="noopener noreferrer">
                or open it in your browser
                <br />
                <b>app.citybucketlist.com</b>
              </a>
              <Link className="app-how" to="/app">
                See how it works
              </Link>
            </div>
            <p className="app-note">On iPhone and Android.</p>
          </div>

          <div className="device-wrap">
            <img
              className="app-phone"
              src={riderDashboardImg}
              width={840}
              height={1650}
              loading="lazy"
              decoding="async"
              alt="The CityBucketList rider dashboard on an iPhone: book a ride, message your preferred driver, plan a trip with Buckee, and share your referral QR code"
            />
          </div>
        </div>
      </section>

      {/* ── Agent Connect (teaser → /agent-connect) ── */}
      <section className="band agent-band">
        <div className="band-inner agent-inner">
          <div className="agent-copy">
            <div className="section-eyebrow">new · agent connect</div>
            <h2 className="section-h2">
              Use CBL <span className="it">by just asking</span>
            </h2>
            <p className="section-lede">
              Connect your own AI assistant, Claude, ChatGPT or any app that supports MCP custom
              connectors, to your CityBucketList account. Check a ride, get your driver&rsquo;s
              price, or see today&rsquo;s schedule. You approve every connection, and nothing books
              without your yes.
            </p>
            <Link className="btn-primary" to="/agent-connect">
              See Agent Connect →
            </Link>
          </div>
          <div>
            <div className="agent-asks">
              <div className="agent-ask">
                <small>riders</small>&ldquo;Book my usual airport ride Friday at 6am.&rdquo;
              </div>
              <div className="agent-ask">
                <small>riders</small>&ldquo;What&rsquo;s my driver&rsquo;s price to PIT tomorrow 5pm?&rdquo;
              </div>
              <div className="agent-ask">
                <small>drivers</small>&ldquo;What&rsquo;s on my schedule today?&rdquo;
              </div>
            </div>
            <p className="agent-url">
              Connection URL: <b>app.citybucketlist.com/mcp</b>
            </p>
          </div>
        </div>
      </section>

      {/* ── Read & browse (Blog + Directory) ── */}
      <section className="band">
        <div className="band-inner">
          <div className="section-eyebrow">more to explore</div>
          <h2 className="section-h2" style={{ marginBottom: 28 }}>
            Read up <span className="it">& browse local</span>
          </h2>
          <div className="more-grid">
            <Link to="/blog" className="more-card">
              <img src={blogImage} alt="CBL Blog: local guides and stories" width={640} height={640} loading="lazy" decoding="async" />
              <div className="overlay">
                <div className="tag">CBL Blog</div>
                <h3>Stay in the know</h3>
                <p>Local guides, tips, and stories to plan your next adventure.</p>
                <span className="go">Read now</span>
              </div>
            </Link>
            <Link
              to="/directory"
              className="more-card"
            >
              <img src={directoryImage} alt="City Bucket List local directory" width={640} height={640} loading="lazy" decoding="async" />
              <div className="overlay">
                <div className="tag">Directory & Savings</div>
                <h3>Find local businesses</h3>
                <p>Browse the City Bucket List directory and member savings near you.</p>
                <span className="go">Explore directory</span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="band cta-band">
        <div className="band-inner">
          {session ? (
            <>
              <h2>
                Ready to <span className="it">explore?</span>
              </h2>
              <p>Check out our member directory or read real local stories on the CBL Blog.</p>
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '1.5rem' }}>
                <Link className="btn-primary" to="/directory">
                  Browse Directory
                </Link>
                <Link className="btn-ghost" to="/blog">
                  Read CBL Blog
                </Link>
              </div>
            </>
          ) : (
            <>
              <h2>
                What's on <span className="it">your bucket list?</span>
              </h2>
              <p>Join free and let locals everywhere help you feel at home in any city you visit.</p>
              <Link className="btn-primary" to="/login">
                Join City Bucket List
              </Link>
            </>
          )}
        </div>
      </section>

      <JoinModal open={joinOpen} onClose={() => setJoinOpen(false)} source="home-hero" />
    </main>
  );
}
