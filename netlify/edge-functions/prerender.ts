// CBL Blog prerender — Netlify Edge Function.
//
// The site is a client-rendered React SPA, so crawlers (Google) and AI answer
// engines would otherwise see an empty <div id="root"></div>. This function
// runs on /blog and /blog/:slug, fetches the post JSON from Supabase, and
// injects real, crawlable HTML + full SEO metadata (title, description,
// canonical, Open Graph, Twitter, and Article JSON-LD) into the shell BEFORE it
// reaches the client. Real visitors still get the full SPA — React's
// createRoot().render() replaces the #root content on load, so there's no
// user-agent sniffing and no cloaking. See netlify.toml for the path config.

import type { Context } from 'https://edge.netlify.com';
// Plain data shared with src/app/pages/FAQ.tsx, so the FAQ markup always
// matches the questions on the page.
import { FAQ_DATA } from '../../shared/faq.ts';
// Same idea for /agent-connect: its URL, capabilities and FAQ live in one file.
import {
  AGENT_CONNECT_FAQ,
  AGENT_CONNECT_URL,
  TEAM_TOOLS,
  DRIVER_CAPABILITIES,
  RIDER_CAPABILITIES,
  SAFETY_POINTS,
} from '../../shared/agentConnect.ts';

const SUPABASE_URL = 'https://jgbaqzgkdqqvxmqytgsx.supabase.co';
const PUBLISHABLE = 'sb_publishable_ftx_EkI4-nj0vfUqbP0FzQ_XRGsXZJ9';
// Square logo (matches the favicon/apple-touch-icon) — used as the default
// share-preview image wherever a page has no image of its own. The old
// default (cbl-map-backdrop.jpg, a 1800x478 wide hero banner) had too extreme
// an aspect ratio for iMessage/Facebook/Twitter link previews, which silently
// drop the image and show text-only when it's this far from ~1.91:1 or 1:1.
const OG_FALLBACK = '/CBL-1024.png';

// Security headers — set here because netlify.toml [[headers]] do NOT apply to
// edge-function responses (this function returns its own Response). Mirrors the
// [[headers]] block in netlify.toml, which covers static assets + non-edge routes.
const CSP =
  "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; " +
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://www.googletagmanager.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.gstatic.com https://*.adtrafficquality.google; " +
  "style-src 'self' 'unsafe-inline' https://use.typekit.net https://p.typekit.net https://fonts.googleapis.com; " +
  "font-src 'self' data: https://use.typekit.net https://p.typekit.net https://fonts.gstatic.com; " +
  "img-src 'self' data: https:; " +
  "media-src 'self' data: https:; " +
  "connect-src 'self' https://*.supabase.co https://use.typekit.net https://p.typekit.net https://ipwho.is https://ipapi.co https://api.bigdatacloud.net https://api.open-meteo.com https://*.googleapis.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google; " +
  "frame-src 'self' https://challenges.cloudflare.com https://www.google.com https://maps.google.com https://*.google.com https://*.doubleclick.net https://*.googlesyndication.com https://*.adtrafficquality.google; upgrade-insecure-requests";
const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'Permissions-Policy': 'geolocation=(self), microphone=(self), camera=(), payment=()',
  'Content-Security-Policy': CSP,
};

type Media = { slot?: string; type?: string; url?: string; alt?: string; credit?: string | null };
type Post = {
  slug: string;
  title: string;
  subtitle?: string | null;
  kicker?: string | null;
  vertical?: string | null;
  city?: string | null;
  excerpt?: string | null;
  body_md?: string | null;
  hero_image?: string | null;
  media?: Media[] | null;
  author_name?: string | null;
  drivers_take?: string | null;
  drivers_take_name?: string | null;
  riders_take?: string | null;
  riders_take_name?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  published_at?: string | null;
  updated_at?: string | null;
};

/** Strip the *gold accent* markers a post title may carry. Mirrors plainTitle()
 *  in src/app/lib/blog.ts — edge functions can't import from src/. Without this,
 *  literal asterisks leak into og:title, twitter:title, <title> and JSON-LD. */
const plainTitle = (t: string) => (t || '').replace(/\*/g, '');

const esc = (s: string): string =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** JSON-LD lives inside a <script> block, where the HTML parser hunts for a
 *  literal "</script>" long before the JSON parser sees anything. Member-authored
 *  listing titles can contain exactly that, so escape the three characters that
 *  could close the tag early. \u003c and friends are ordinary JSON escapes, so
 *  the data a crawler reads is byte-for-byte the same. */
const jsonLdSafe = (v: unknown): string =>
  JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

// Minimal, dependency-free Markdown -> HTML (mirrors the app's Markdown
// component: h2/h3, bold, italic, links, unordered lists, blockquotes,
// paragraphs). Content is escaped first, so output is XSS-safe.
function inlineMd(raw: string): string {
  let s = esc(raw);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/_([^_]+)_/g, '<em>$1</em>');
  s = s.replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g, '<a href="$2">$1</a>');
  return s;
}

function mdToHtml(md: string): string {
  const blocks = md.replace(/\r\n/g, '\n').split(/\n{2,}/);
  const out: string[] = [];
  for (const block of blocks) {
    const b = block.trim();
    if (!b) continue;
    if (b.startsWith('### ')) {
      out.push(`<h3>${inlineMd(b.slice(4))}</h3>`);
    } else if (b.startsWith('## ')) {
      out.push(`<h2>${inlineMd(b.slice(3))}</h2>`);
    } else if (b.startsWith('# ')) {
      out.push(`<h2>${inlineMd(b.slice(2))}</h2>`);
    } else if (/^>\s?/.test(b)) {
      const inner = b.split('\n').map((l) => inlineMd(l.replace(/^>\s?/, ''))).join('<br/>');
      out.push(`<blockquote>${inner}</blockquote>`);
    } else if (/^[-*]\s+/.test(b)) {
      const items = b.split('\n').filter((l) => /^[-*]\s+/.test(l)).map((l) => `<li>${inlineMd(l.replace(/^[-*]\s+/, ''))}</li>`).join('');
      out.push(`<ul>${items}</ul>`);
    } else {
      out.push(`<p>${inlineMd(b)}</p>`);
    }
  }
  return out.join('\n');
}

const absUrl = (origin: string, u?: string | null): string =>
  !u ? `${origin}${OG_FALLBACK}` : /^https?:\/\//.test(u) ? u : `${origin}${u.startsWith('/') ? '' : '/'}${u}`;

type HeadMeta = {
  title: string;
  description: string;
  url: string;
  image: string;
  type: string;
  jsonld?: unknown;
  /** Keep the page out of search results. */
  noindex?: boolean;
  /** Extra <link> tags, e.g. a preload for the page's main image. */
  links?: string[];
};

function injectHead(html: string, meta: HeadMeta): string {
  const tags = [
    ...(meta.noindex ? ['<meta name="robots" content="noindex" />'] : []),
    ...(meta.links || []),
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<link rel="canonical" href="${esc(meta.url)}" />`,
    `<meta property="og:type" content="${esc(meta.type)}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(meta.url)}" />`,
    `<meta property="og:image" content="${esc(meta.image)}" />`,
    `<meta property="og:site_name" content="City Bucket List" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:image" content="${esc(meta.image)}" />`,
  ];
  if (meta.jsonld) tags.push(`<script type="application/ld+json">${jsonLdSafe(meta.jsonld)}</script>`);
  // Strip the default SEO tags baked into index.html so we don't duplicate them.
  let out = html
    .replace(/\s*<meta name="description"[^>]*>/gi, '')
    .replace(/\s*<meta property="og:[^"]*"[^>]*>/gi, '')
    .replace(/\s*<meta name="twitter:[^"]*"[^>]*>/gi, '')
    .replace(/\s*<link rel="canonical"[^>]*>/gi, '');
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(meta.title)}</title>`);
  out = out.replace('</head>', `${tags.join('\n    ')}\n  </head>`);
  return out;
}

// ── Static marketing pages: real crawlable title/meta/OG + hero content ──
// These are client-rendered in the SPA; without prerender a crawler sees an
// empty shell. Content mirrors each page's hero so bots/AI engines get real,
// non-cloaked HTML (React replaces #root for JS visitors).
type StaticPage = {
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  sub?: string;
  body: string;
  /** Keep this page out of search results (sign-in pages). */
  noindex?: boolean;
};
const SAAS_NOTE =
  'City Bucket List is a software-as-a-service private-membership platform — not a rideshare, transportation provider, or passenger carrier.';

// Titles stay under ~60 characters and descriptions under ~155: Google cuts
// longer ones off mid-word in results (SEO audit, Nov 2026). Every title and
// description in this table was reworded in that pass, so Brian has reviewed
// the membership wording here; keep new copy to the same rules.
const STATIC_PAGES: Record<string, StaticPage> = {
  '/': {
    title: 'City Bucket List | Live Like a Local in Pittsburgh',
    description:
      'A private membership for living like a local in Pittsburgh and beyond: independent drivers you know, local eats, attractions and Buckee, your AI concierge.',
    eyebrow: "what's on your bucket list?",
    // Same words as the (visually hidden) h1 on the live home page.
    h1: 'City Bucket List: live like a local in Pittsburgh and every city you visit',
    sub: 'Private, scheduled rides · local eats & drinks · attractions · travel · your AI concierge Buckee',
    body: `<p>${SAAS_NOTE} Members schedule private rides with independent local drivers they already know, discover top-rated restaurants and attractions near them, plan travel, and get personalized recommendations from Buckee, the CBL AI city concierge.</p><h2>What you can do on City Bucket List</h2><ul><li>Book a private, scheduled ride with a driver you already know</li><li>Find top local restaurants and reserve a table</li><li>Discover top-rated attractions and things to do near you</li><li>Plan hotels, weekend trips, and full itineraries</li><li>Browse the local directory, classifieds, and member deals</li><li>Read the CBL Blog — where the locals go</li></ul>`,
  },
  '/transportation': {
    title: 'Schedule an Independent Driver You Know | City Bucket List',
    description:
      'Members schedule rides ahead with independent local drivers they already know. Never on-demand and never a stranger. Free to join as a rider.',
    eyebrow: 'cbl private · scheduled rides',
    h1: 'Transportation — your city, your way',
    sub: 'Private, scheduled, your-own-driver rides',
    body: `<p>CBL rides are scheduled, by-invitation, and your-own-driver — every ride is booked at least 12 hours ahead, so you always know who is picking you up. ${SAAS_NOTE} Third-party partner options (Uber, Lyft, autonomous) are coming soon for trips an independent driver cannot cover.</p><h2>Three ways to join</h2><ul><li>Riders — ride with a trusted local driver, free to join</li><li>Drivers — build your own private rider base, keep 100% of your fare</li><li>Concierge partners — hotels and businesses that connect guests to drivers</li></ul>`,
  },
  '/eats-and-drinks': {
    title: 'Top Local Restaurants Near You | City Bucket List',
    description:
      'Top-rated local restaurants near you, picked by the drivers, bartenders and regulars who live here. Real ratings, real photos and reserve-a-table links.',
    eyebrow: "what's on your list tonight?",
    h1: 'Eats & Drinks — top local restaurants near you',
    sub: 'Breakfast · lunch · dinner · dessert, picked by locals',
    body: `<p>The best local restaurants near you — breakfast, lunch, dinner and dessert — with real ratings and reviews pulled live, plus reserve-a-table links. Real picks from the people who live here, not recycled top-tens. ${SAAS_NOTE}</p><h2>Find your spot</h2><ul><li>Top-rated restaurants near you by cuisine</li><li>Reserve a table on OpenTable</li><li>Book a private ride to dinner</li></ul>`,
  },
  '/travels': {
    title: 'Hotels, Weekend Trips & Itineraries | City Bucket List',
    description:
      'Plan your trip with City Bucket List: hotels, B&Bs, short-term rentals, weekend day trips and multi-day itineraries, with Buckee planning the rest.',
    eyebrow: 'cbl curated · booking launching soon',
    h1: 'Travels — plan it, book it, live it',
    sub: 'Hotels · resorts · trips · itineraries',
    body: `<p>Hotels, B&Bs, short-term rentals, weekend day trips, and full multi-day itineraries — curated by CBL, with full hotel and flight booking launching soon. Buckee, your AI concierge, plans the rest. ${SAAS_NOTE}</p>`,
  },
  '/meet-buckee': {
    title: 'Meet Buckee, Your AI City Concierge | City Bucket List',
    description:
      'Meet Buckee, the City Bucket List AI concierge. Ask about the city in English, Spanish, French or Portuguese for restaurants, attractions and itineraries.',
    eyebrow: 'meet your concierge',
    h1: 'Meet Buckee — your AI city concierge',
    sub: 'Ask him anything about the city',
    body: `<p>Buckee is the City Bucket List AI concierge. Ask him anything about the city — in English, Spanish, French or Portuguese — and he plans rides, restaurant reservations, attractions, and full itineraries for you. ${SAAS_NOTE}</p>`,
  },
  '/our-story': {
    title: 'Our Story: Locals Helping Travelers | City Bucket List',
    description:
      'City Bucket List grew from locals helping travelers feel at home into a private membership for local discovery, so you can live like a local anywhere.',
    eyebrow: 'since day one',
    h1: 'Our story — locals everywhere',
    sub: 'Friends from anywhere',
    body: `<p>City Bucket List grew from locals helping travelers feel at home into a full lifestyle and local-discovery membership. ${SAAS_NOTE} Our mission is to help you live like a local — with a driver you know, the best local spots, and an AI concierge in your pocket.</p>`,
  },
  '/how-it-works': {
    title: 'How It Works: Drivers You Know | City Bucket List',
    description:
      "City Bucket List isn't on-demand. It's a private membership where independent drivers build their own rider network and riders ride with someone they know.",
    eyebrow: 'private membership association',
    h1: 'How it works — scheduled rides, drivers you know',
    sub: 'For riders, drivers, and concierge partners',
    body: `<p>City Bucket List isn't on-demand. It's a private membership for scheduled rides — drivers build their own network of riders, and riders ride with someone they've already met. Need a quick one-off? Use whatever rideshare you like. ${SAAS_NOTE}</p><h2>Three ways to join</h2><ul><li>Riders — ride with a driver you already met, free to join</li><li>Drivers — build a private rider base and keep your full fare</li><li>Concierge partners — connect your guests to trusted drivers</li></ul>`,
  },
  '/concierge': {
    title: 'Hotel & Concierge Partner Program | City Bucket List',
    description:
      'Better stays for guests, a share for staff. A free partner program for hotels and hospitality teams: trusted independent drivers for guests and a share of the 10% concierge fee.',
    eyebrow: 'hotels & hospitality · partner program',
    h1: 'Hotel & Concierge Program',
    sub: 'Better stays for guests',
    body: `<p>A free partner program for hotels, residences, senior communities, venues, and hospitality teams. Connect guests with trusted independent drivers, plan complete itineraries, and earn a share of the 10% concierge fee on every guest ride paid in the app. Your property sets the split. ${SAAS_NOTE}</p>`,
  },
  '/partner-restaurants': {
    title: 'Restaurant Partners: Reach Local Diners | City Bucket List',
    description:
      'Reach the members and independent drivers deciding where to eat tonight. Featured placement, website and app access, and your own delivery driver network.',
    eyebrow: 'eats & drinks · partner program',
    h1: 'Restaurant Partners',
    sub: 'Reach the locals deciding where to eat',
    body: `<p>CBL members and local drivers use City Bucket List to decide where to eat and drink. Restaurant partners get top placement, full website and app access, and can even build their own delivery driver network. ${SAAS_NOTE}</p>`,
  },
  '/partner-attractions': {
    title: 'Attraction & Venue Partners | City Bucket List',
    description:
      'Put your attraction, venue or experience in front of members planning their next outing, with sponsored top placement and ticketed booking.',
    eyebrow: 'attractions · partner program',
    h1: 'Attraction & Venue Partners',
    sub: 'Get in front of local explorers',
    body: `<p>Get your attraction, venue, or experience in front of City Bucket List members planning their next outing — sponsored spots appear first, plus ticketed bookings and a partner badge. ${SAAS_NOTE}</p>`,
  },
  '/affiliates': {
    title: 'Affiliate & Commission Program | City Bucket List',
    description:
      'Join the City Bucket List partner network and earn commission across the platform: transportation, restaurants, attractions, travel and more.',
    eyebrow: 'partners · commission program',
    h1: 'Affiliate & Commission Program',
    sub: 'Earn across the platform',
    body: `<p>Join the City Bucket List partner network and earn commission across the platform — transportation, restaurants, attractions, and travel. ${SAAS_NOTE}</p>`,
  },
  '/faq': {
    title: 'FAQ: How City Bucket List Works',
    description:
      'Is City Bucket List a rideshare company? How do membership, payments and independent drivers work? Answers to the questions members ask most.',
    eyebrow: 'questions · how the platform works',
    h1: 'Frequently Asked Questions',
    body: `<p>Answers to common questions about City Bucket List. ${SAAS_NOTE} It connects members who schedule rides directly with independent contractors they already know.</p>`,
  },
  '/contact': {
    title: 'Contact Us | City Bucket List',
    description: 'Get in touch with the City Bucket List team for support, partnerships and general questions.',
    eyebrow: 'support · we’re here to help',
    h1: 'Contact City Bucket List',
    body: `<p>Get in touch with the City Bucket List team for support, partnerships, or general questions. ${SAAS_NOTE}</p>`,
  },
  '/login': {
    title: 'Join Free or Sign In | City Bucket List',
    description:
      'Join City Bucket List free or sign in: a private membership for scheduled rides with drivers you know, local eats, attractions and travel.',
    eyebrow: 'private membership · free to join',
    h1: 'Join City Bucket List',
    sub: 'Free to join',
    body: `<p>Join City Bucket List free or sign in to your account. ${SAAS_NOTE}</p>`,
    noindex: true,
  },
  '/delivery': {
    title: 'CBL Delivery, Coming Soon | City Bucket List',
    description:
      'Same-day local delivery powered by independent local drivers, coming soon from City Bucket List. Leave your email and we’ll tell you when it’s live.',
    eyebrow: 'coming soon',
    h1: 'CBL Delivery',
    sub: 'Same-day local delivery, coming soon',
    body: `<p>Same-day local delivery, powered by independent local drivers — coming soon. ${SAAS_NOTE}</p>`,
  },
  '/feedback': {
    title: 'Share Your Feedback | City Bucket List',
    description: 'Share your feedback with the City Bucket List team. We read every one.',
    eyebrow: 'your voice · we read every one',
    h1: 'Share Your Feedback',
    body: `<p>Tell us what you think — we read every message. ${SAAS_NOTE}</p>`,
  },
  '/terms': {
    title: 'Terms & Conditions | City Bucket List',
    description: 'The terms and conditions for using City Bucket List, operated by Citybucketlist.com, LLC.',
    eyebrow: 'legal',
    h1: 'Terms & Conditions',
    body: `<p>The terms and conditions for using City Bucket List, operated by Citybucketlist.com, LLC. ${SAAS_NOTE}</p>`,
  },
  '/app': {
    title: 'Get the CityBucketList App for iPhone and Android',
    description:
      'Get the CityBucketList app on the App Store and Google Play: message your driver before you ride, plan the trip with Buckee, and share your member code.',
    eyebrow: 'now on iphone and android',
    h1: 'Get the CityBucketList app',
    sub: 'Your city. Your driver.',
    body: `<p>The CityBucketList app is on the App Store and Google Play, and the same account works in your browser at app.citybucketlist.com. Text your independent driver before you ride, let Buckee plan the whole trip, and share your member code. ${SAAS_NOTE}</p><ul><li><a href="https://apps.apple.com/us/app/citybucketlist/id6809569228">Download on the App Store</a></li><li><a href="https://play.google.com/store/apps/details?id=com.citybucketlist.app">Get it on Google Play</a></li></ul>`,
  },
  '/agent-connect': {
    title: 'Agent Connect: Use CityBucketList With Your AI',
    description:
      'Connect Claude, ChatGPT or any MCP-enabled AI assistant to your CityBucketList account and use CBL by just asking. Check rides, get prices, see schedules.',
    eyebrow: 'agent connect · works with claude and chatgpt',
    h1: 'Agent Connect: use CityBucketList by just asking',
    sub: 'Connect your own AI assistant to your CityBucketList account',
    body: `<p>Agent Connect lets members connect their own AI assistant (Claude, ChatGPT, or other compatible apps) to their CityBucketList account and use CBL by just asking. ${SAAS_NOTE} Riders book with their own chosen independent driver.</p><h2>How to connect</h2><p>Choose your assistant at https://app.citybucketlist.com/agent-connect or in Settings under Agent Connect. Follow the steps for your app, then sign in to CityBucketList and select Allow. You can disconnect in Settings at any time.</p><p>Server URL <code>${esc(AGENT_CONNECT_URL)}</code></p><h2>What agents can do for riders today</h2><ul>${RIDER_CAPABILITIES.map((c) => `<li>${esc(c)}</li>`).join('')}</ul><h2>What agents can do for drivers today</h2><ul>${DRIVER_CAPABILITIES.map((c) => `<li>${esc(c)}</li>`).join('')}</ul><h2>Concierges and partners</h2><p>Choose additional tools when connecting.</p><ul>${TEAM_TOOLS.map((c) => `<li>${esc(c)}</li>`).join('')}</ul><h2>Safety</h2><ul>${SAFETY_POINTS.map((s) => `<li><strong>${esc(s.title)}.</strong> ${esc(s.text)}</li>`).join('')}</ul><h2>Agent Connect FAQ</h2>${AGENT_CONNECT_FAQ.map((f) => `<h3>${esc(f.question)}</h3><p>${esc(f.answer)}</p>`).join('')}`,
  },
  '/arcade': {
    title: 'Arcade: Free Games | City Bucket List',
    description:
      'A couple of free games we built for fun, open to riders, drivers and everyone in between. Play ParKING and CBL Pinball in your browser.',
    eyebrow: 'free to play',
    h1: 'Arcade',
    body: `<p>A couple of games we built for fun. Open to riders, drivers and everyone in between.</p>`,
  },
};

function renderStatic(p: StaticPage): string {
  return `<main><p>${esc(p.eyebrow)}</p><h1>${esc(p.h1)}</h1>${p.sub ? `<p>${esc(p.sub)}</p>` : ''}${p.body}</main>`;
}

// ── Site menu + footer, in the HTML Google downloads first ──
// The live menu only exists once React loads, so without this every
// prerendered page was a dead end with no links to the rest of the site (SEO
// audit, Nov 2026). Mirrors the menu in src/app/components/Layout.tsx; React
// replaces it for real visitors, the same as the page text.
const SITE_LINKS: { label: string; links: [string, string][] }[] = [
  { label: 'About', links: [['/our-story', 'Our Story'], ['/meet-buckee', 'Meet the Buckee Family'], ['/how-it-works', 'How It Works'], ['/agent-connect', 'Agent Connect'], ['/faq', 'FAQ'], ['/contact', 'Contact Us']] },
  { label: 'Explore', links: [['/travels', 'Travels'], ['/transportation', 'Transportation'], ['/eats-and-drinks', 'Eats & Drinks'], ['/attractions', 'Attractions'], ['/delivery', 'Delivery'], ['/arcade', 'Arcade']] },
  { label: 'Partners', links: [['/concierge', 'Hotel & Concierge Program'], ['/affiliates', 'Become An Affiliate'], ['/partner-restaurants', 'Partner Restaurants'], ['/partner-attractions', 'Partner Attractions']] },
  { label: 'Read & browse', links: [['/blog', 'CBL Blog'], ['/directory', 'Local Directory'], ['/app', 'Get the App']] },
];

function renderSiteNav(): string {
  const groups = SITE_LINKS.map(
    (g) => `<li>${esc(g.label)}<ul>${g.links.map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`).join('')}</ul></li>`,
  ).join('');
  return `<nav aria-label="Main"><a href="/">City Bucket List</a><ul>${groups}</ul></nav>`;
}

function renderSiteFooter(): string {
  // Same links as the live footer in Layout.tsx.
  return `<footer><ul><li><a href="/our-story">Story</a></li><li><a href="/faq">FAQ</a></li><li><a href="/contact">Contact</a></li><li><a href="/affiliates">Partners</a></li><li><a href="/app">Get the App</a></li><li><a href="/agent-connect">Agent Connect</a></li><li><a href="https://app.citybucketlist.com/privacy">Privacy</a></li><li><a href="https://app.citybucketlist.com/terms">Terms</a></li><li><a href="https://app.citybucketlist.com/membership">Membership</a></li></ul></footer>`;
}

function injectRoot(html: string, content: string): string {
  return html.replace(/<div id="root">\s*<\/div>/, `<div id="root">${renderSiteNav()}${content}${renderSiteFooter()}</div>`);
}

/** Cut a description to what Google shows (~155 characters), at a word. */
function clampDescription(d: string, max = 155): string {
  const t = String(d || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:—-]+$/, '')}…`;
}

/** Blog post <title>: add the "CBL Blog" tag only when it still fits in ~60. */
function postTitle(p: Post): string {
  const base = (p.seo_title || plainTitle(p.title)).trim();
  const tagged = `${base} | CBL Blog`;
  return tagged.length <= 60 ? tagged : base;
}

const SOCIAL_PROFILES = [
  'https://www.youtube.com/@CitybucketlistCBL',
  'https://www.instagram.com/citybucketlist_com/',
  'https://www.tiktok.com/@citybucketlist.com',
  'https://x.com/citybucketlists',
  'https://www.facebook.com/groups/cbl.mobi',
  'https://apps.apple.com/us/app/citybucketlist/id6809569228',
  'https://play.google.com/store/apps/details?id=com.citybucketlist.app',
];

function organizationLd(origin: string, description: string) {
  return {
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: 'City Bucket List',
    alternateName: ['CityBucketList', 'CBL'],
    legalName: 'Citybucketlist.com, LLC',
    url: `${origin}/`,
    logo: { '@type': 'ImageObject', url: `${origin}/CBL-1024.png`, width: 1024, height: 1024 },
    image: `${origin}/CBL-1024.png`,
    description,
    areaServed: { '@type': 'City', name: 'Pittsburgh' },
    sameAs: SOCIAL_PROFILES,
  };
}

function websiteLd(origin: string) {
  return {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    name: 'City Bucket List',
    alternateName: 'CityBucketList',
    url: `${origin}/`,
    publisher: { '@id': `${origin}/#organization` },
    inLanguage: 'en-US',
  };
}

function renderPost(origin: string, p: Post, related: Post[] = []): string {
  const heroAlt = (Array.isArray(p.media) ? p.media.find((m) => m.slot === 'hero')?.alt : '') || plainTitle(p.title);
  const gallery = (Array.isArray(p.media) ? p.media : []).filter((m) => m.url && m.url !== p.hero_image && m.slot !== 'partner');
  const parts: string[] = ['<article>'];
  if (p.kicker) parts.push(`<p class="kicker">${esc(p.kicker)}</p>`);
  parts.push(`<h1>${esc(plainTitle(p.title))}</h1>`);
  if (p.subtitle) parts.push(`<p class="dek">${esc(p.subtitle)}</p>`);
  if (p.author_name) parts.push(`<p class="byline">By ${esc(p.author_name)}${p.city ? ` · ${esc(p.city)}` : ''}</p>`);
  if (p.hero_image) parts.push(`<img src="${esc(absUrl(origin, p.hero_image))}" alt="${esc(heroAlt)}" width="1200" height="740" />`);
  if (p.body_md) parts.push(mdToHtml(p.body_md));
  if (p.drivers_take) parts.push(`<aside><p class="label">Driver's Take</p><blockquote>${esc(p.drivers_take)}</blockquote>${p.drivers_take_name ? `<p>— ${esc(p.drivers_take_name)}</p>` : ''}</aside>`);
  if (p.riders_take) parts.push(`<aside><p class="label">Rider's Take</p><blockquote>${esc(p.riders_take)}</blockquote>${p.riders_take_name ? `<p>— ${esc(p.riders_take_name)}</p>` : ''}</aside>`);
  for (const m of gallery) {
    if (m.type === 'video') {
      parts.push(`<figure><video controls src="${esc(absUrl(origin, m.url))}"></video>${m.alt ? `<figcaption>${esc(m.alt)}</figcaption>` : ''}</figure>`);
    } else {
      parts.push(`<figure><img src="${esc(absUrl(origin, m.url))}" alt="${esc(m.alt || '')}" />${m.alt ? `<figcaption>${esc(m.alt)}</figcaption>` : ''}</figure>`);
    }
  }
  // "Keep exploring": the same up-to-three related posts the live page shows,
  // so posts link to each other and back to the main pages in the first HTML.
  if (related.length) {
    parts.push(
      `<section><h2>Keep exploring</h2><ul>${related
        .map((r) => `<li><a href="/blog/${esc(r.slug)}">${esc(plainTitle(r.title))}</a></li>`)
        .join('')}</ul><p><a href="/blog">All stories on the CBL Blog</a></p></section>`,
    );
  }
  parts.push('</article>');
  return parts.join('\n');
}

/** Up to 3 related posts: same vertical first, then same city, then newest.
 *  Mirrors pickRelated() in src/app/pages/BlogPost.tsx. */
function pickRelated(all: Post[], current: Post): Post[] {
  const others = all.filter((p) => p.slug !== current.slug);
  const score = (p: Post) =>
    (current.vertical && p.vertical === current.vertical ? 2 : 0) + (current.city && p.city === current.city ? 1 : 0);
  return others
    .map((p, i) => ({ p, i, s: score(p) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, 3)
    .map((x) => x.p);
}

function articleJsonLd(origin: string, p: Post) {
  const url = `${origin}/blog/${p.slug}`;
  const breadcrumbs = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: 'CBL Blog', item: `${origin}/blog` },
      { '@type': 'ListItem', position: 3, name: plainTitle(p.title), item: url },
    ],
  };
  return { '@context': 'https://schema.org', '@graph': [postingLd(origin, p), breadcrumbs] };
}

function postingLd(origin: string, p: Post) {
  return {
    '@type': 'BlogPosting',
    headline: plainTitle(p.title),
    description: p.seo_description || p.excerpt || p.subtitle || '',
    image: [absUrl(origin, p.hero_image)],
    datePublished: p.published_at || undefined,
    dateModified: p.updated_at || p.published_at || undefined,
    author: { '@type': 'Person', name: p.author_name || 'City Bucket List' },
    publisher: {
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: 'City Bucket List',
      logo: { '@type': 'ImageObject', url: `${origin}/CBL-1024.png` },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${origin}/blog/${p.slug}` },
    ...(p.city ? { locationCreated: { '@type': 'Place', name: p.city } } : {}),
  };
}

// ── Directory listings: per-listing share cards ───────────────────────────────
// /directory?listing=<id> deep-links to a single ad — it's exactly the URL the
// detail modal's share bar hands out. Without per-listing metadata, Facebook, X
// and LinkedIn all preview the generic directory card. Driver ads are the case
// that matters: a $19.99/mo Driver Member sharing their "Need a Ride?" card
// should see their own headline and photo in the preview, not the site logo.
//
// Read with the publishable (anon) key only — never the service role. The
// public-read RLS policy already limits rows to active, non-expired listings,
// and driver posts to drivers with an active membership. A row RLS hides comes
// back empty here and we fall through to the generic directory card.

type DriverAd = {
  name?: string | null;
  photo?: string | null;
  carPhoto?: string | null;
  car?: string | null;
  color?: string | null;
  plate?: string | null;
  plateState?: string | null;
  phone?: string | null;
  // Opt-in (Oct 26 2026): the number is published only when the driver ticked it.
  showPhone?: boolean | null;
  since?: string | null;
  availability?: string | null;
};

/** Where a rider joins and books a driver: the driver's own code link. */
const driverBookingUrl = (code: string): string =>
  `https://app.citybucketlist.com/r/${encodeURIComponent(code)}`;

type Listing = {
  id: number | string;
  title: string;
  description?: string | null;
  category: string;
  price?: number | string | null;
  price_type?: string | null;
  city?: string | null;
  state?: string | null;
  nationwide?: boolean | null;
  photos?: string[] | null;
  posted_by_name?: string | null;
  driver_referral_code?: string | null;
  driver_ad?: DriverAd | null;
};

// Mirrors CATEGORY_OPTIONS in src/app/pages/Directory.tsx.
const LISTING_CATEGORY: Record<string, string> = {
  general: 'Classified',
  ride_request: 'Rider Request',
  driver_post: 'Driver Available',
  vehicles: 'Vehicles',
  electronics: 'Electronics',
  furniture: 'Furniture',
  services: 'Services',
  jobs: 'Jobs',
  housing: 'Housing',
  tickets: 'Tickets',
  free: 'Free',
};

/** Collapse a member-written field to a single clean line, cut at a word
 *  boundary. Listing copy is user-authored: line breaks, runs of spaces and
 *  descriptions far past any preview limit all turn up in real posts. */
function oneLine(raw: string | null | undefined, max: number): string {
  const s = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:—-]+$/, '')}…`;
}

/** Only real http(s) URLs and site-root paths are allowed to become og:image.
 *  Photo URLs come from member uploads, so empty strings and anything odd fall
 *  back to the CBL card instead of emitting a preview image that 404s. */
const safeImage = (u: unknown): string | null => {
  const s = typeof u === 'string' ? u.trim() : '';
  return /^https?:\/\/\S+$/i.test(s) || /^\/[^/\s]\S*$/.test(s) ? s : null;
};

/** photos[0] first; then a driver's car photo, then their portrait; then the
 *  CBL square card (absUrl's own fallback) so there is always an image. */
function listingImage(origin: string, l: Listing): string {
  const fromPhotos = (Array.isArray(l.photos) ? l.photos : []).map(safeImage).find(Boolean);
  const ad = l.driver_ad || {};
  return absUrl(origin, fromPhotos || safeImage(ad.carPhoto) || safeImage(ad.photo));
}

const listingPlace = (l: Listing): string =>
  l.nationwide ? 'Nationwide' : [l.city, l.state].filter(Boolean).join(', ');

// Mirrors the card price in Directory.tsx; "Contact for price" is left out of
// the share text, where it only eats characters.
const listingPrice = (l: Listing): string =>
  l.price_type === 'free' ? 'Free' : l.price !== null && l.price !== undefined && l.price !== '' ? `$${l.price}` : '';

type ListingCard = {
  isDriver: boolean;
  ad: DriverAd;
  driverName: string;
  place: string;
  price: string;
  label: string;
  title: string;
  description: string;
};

function listingCard(l: Listing): ListingCard {
  const ad = l.driver_ad || {};
  const isDriver = l.category === 'driver_post' || !!l.driver_referral_code;
  const driverName = oneLine(ad.name || l.posted_by_name, 40);
  const place = listingPlace(l);
  const price = listingPrice(l);
  const label = LISTING_CATEGORY[l.category] || 'Classified';

  // Keep og:title inside what the networks actually show (~90 chars) — the ad's
  // own headline first, then who/where it belongs to.
  const title = isDriver
    ? `${oneLine(l.title, 62)} — ${driverName || 'an independent driver'} on City Bucket List`
    : `${oneLine(l.title, 72)} — City Bucket List Directory`;

  const lead = [
    ...new Set(
      [
        isDriver ? [driverName, 'independent driver'].filter(Boolean).join(' · ') : label,
        place,
        price,
      ].filter(Boolean),
    ),
  ].join(' · ');

  // Networks render far less than they accept — keep it to one clean cut. A
  // driver who wrote no ad copy falls back to how they run: scheduled only.
  const body = oneLine(l.description, 180) || (isDriver ? oneLine(ad.availability, 90) : '');
  const description =
    oneLine([lead, body].filter(Boolean).join(' — '), 250) ||
    `${label} on the City Bucket List local directory.`;

  return { isDriver, ad, driverName, place, price, label, title, description };
}

function listingJsonLd(canonical: string, image: string, c: ListingCard, l: Listing) {
  const priced = l.price !== null && l.price !== undefined && l.price !== '';
  const portrait = safeImage(c.ad.photo);
  const mainEntity = c.isDriver
    ? {
        '@type': 'Service',
        name: oneLine(l.title, 110),
        serviceType: 'Scheduled private ride',
        ...(l.driver_referral_code ? { url: driverBookingUrl(l.driver_referral_code) } : {}),
        provider: {
          '@type': 'Person',
          name: c.driverName || 'Independent driver',
          ...(portrait ? { image: portrait } : {}),
        },
        ...(c.place ? { areaServed: { '@type': 'Place', name: c.place } } : {}),
      }
    : priced
      ? {
          '@type': 'Product',
          name: oneLine(l.title, 110),
          description: c.description,
          image: [image],
          offers: {
            '@type': 'Offer',
            price: String(l.price),
            priceCurrency: 'USD',
            availability: 'https://schema.org/InStock',
            url: canonical,
          },
        }
      : null;
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: c.title,
    description: c.description,
    url: canonical,
    ...(mainEntity ? { mainEntity } : {}),
  };
}

/** Crawlable body for one listing. Same non-cloaking deal as the blog: React
 *  replaces #root for real visitors. The driver's code link is the way in, the
 *  same as the QR on the card. The phone appears only when the driver opted in
 *  (Oct 26 2026). The email is never prerendered, even when shown on the card:
 *  no reason to hand a member's inbox to address harvesters. */
function renderListing(l: Listing, c: ListingCard, image: string): string {
  const heading = oneLine(l.title, 140);
  const parts: string[] = ['<main><article>'];
  parts.push(`<p>${esc([c.isDriver ? 'Need a Ride?' : c.label, c.place].filter(Boolean).join(' · '))}</p>`);
  parts.push(`<h1>${esc(heading)}</h1>`);
  if (c.price) parts.push(`<p>${esc(c.price)}</p>`);
  parts.push(`<img src="${esc(image)}" alt="${esc(heading)}" />`);
  if (l.description) parts.push(`<p>${esc(oneLine(l.description, 1200))}</p>`);
  if (c.isDriver) {
    const rows = [
      c.driverName ? `Driver: ${c.driverName}` : '',
      [c.ad.color, c.ad.car].filter(Boolean).join(' ') ? `Vehicle: ${[c.ad.color, c.ad.car].filter(Boolean).join(' ')}` : '',
      [c.ad.plate, c.ad.plateState].filter(Boolean).join(' · ') ? `Plate: ${[c.ad.plate, c.ad.plateState].filter(Boolean).join(' · ')}` : '',
      c.ad.since ? `Driving with CBL since ${c.ad.since}` : '',
      c.ad.availability ? String(c.ad.availability) : '',
      c.place ? `Serving ${c.place}` : '',
    ]
      .filter(Boolean)
      .map((r) => `<li>${esc(oneLine(r, 120))}</li>`)
      .join('');
    if (rows) parts.push(`<ul>${rows}</ul>`);
    if (l.driver_referral_code) {
      const who = c.driverName ? oneLine(c.driverName.split(/\s+/)[0], 30) : 'this driver';
      parts.push(
        `<p><a href="${esc(driverBookingUrl(l.driver_referral_code))}">Join and book with ${esc(who)} on City Bucket List</a></p>`,
      );
    }
    if (c.ad.showPhone === true) {
      const phone = oneLine(c.ad.phone, 24);
      const tel = phone.replace(/[^\d+]/g, '');
      if (tel) parts.push(`<p><a href="tel:${esc(tel)}">${esc(phone)}</a></p>`);
    }
  }
  parts.push('<p><a href="/directory">Back to the City Bucket List local directory</a></p>');
  parts.push(`<p>${esc(SAAS_NOTE)}</p>`);
  parts.push('</article></main>');
  return parts.join('\n');
}

const sbHeaders = { apikey: PUBLISHABLE, Authorization: `Bearer ${PUBLISHABLE}` };

export default async function handler(req: Request, context: Context): Promise<Response> {
  const url = new URL(req.url);
  const origin = url.origin;
  const res = await context.next();

  // Only rewrite successful 200 OK HTML documents. Pass through 304 Not Modified,
  // redirects, and errors untouched to avoid body-reading crashes or blank pages.
  if (res.status !== 200) return res;

  const ctype = res.headers.get('content-type') || '';
  // Only rewrite HTML documents; let static assets (images, etc.) pass through.
  if (!ctype.includes('text/html')) return res;

  // Clone the response first so we can fall back to the original response
  // if reading or parsing the text body fails.
  const fallbackRes = res.clone();

  try {
    let html = await res.text();
    // A blog address with no published post answers 404 so Google drops it
    // instead of filing an empty page; everything else here is a real page.
    const finish = (status = 200) =>
      new Response(html, {
        status,
        headers: { 'content-type': 'text/html; charset=utf-8', 'x-cbl-prerender': '1', ...SECURITY_HEADERS },
      });

    try {
      const path = url.pathname === '/' ? '/' : url.pathname.replace(/\/$/, '') || '/';

    // Static marketing pages (home + section/landing pages).
    const staticPage = STATIC_PAGES[path];
    if (staticPage) {
      const canonical = `${origin}${path === '/' ? '/' : path}`;
      const page = {
        '@type': path === '/faq' ? 'FAQPage' : 'WebPage',
        '@id': `${canonical}#webpage`,
        name: staticPage.title,
        description: staticPage.description,
        url: canonical,
        isPartOf: { '@id': `${origin}/#website` },
        // The FAQ page's questions and answers, word for word as on the page.
        ...(path === '/faq'
          ? {
              mainEntity: FAQ_DATA.map((f) => ({
                '@type': 'Question',
                name: f.question,
                acceptedAnswer: { '@type': 'Answer', text: f.answer },
              })),
            }
          : {}),
      };
      // Home carries who CBL is (logo, social profiles) and the site itself;
      // every other page points back to them by @id.
      // Agent Connect: the page, its FAQ (word for word as on the page) and the
      // feature itself as a SoftwareApplication, so AI search and agents can tell
      // what it is, what it connects to and what it can do today.
      const agentConnectLd = {
        '@context': 'https://schema.org',
        '@graph': [
          page,
          {
            '@type': 'FAQPage',
            '@id': `${canonical}#faq`,
            url: canonical,
            isPartOf: { '@id': `${canonical}#webpage` },
            mainEntity: AGENT_CONNECT_FAQ.map((f) => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          },
          {
            '@type': 'SoftwareApplication',
            '@id': `${canonical}#software`,
            name: 'CityBucketList Agent Connect',
            description:
              'Agent Connect lets members connect their own AI assistant (Claude, ChatGPT, or other compatible apps) to their CityBucketList account and use CBL by just asking.',
            url: canonical,
            applicationCategory: 'TravelApplication',
            applicationSubCategory: 'MCP connector',
            operatingSystem: 'Web',
            installUrl: AGENT_CONNECT_URL,
            featureList: [...RIDER_CAPABILITIES.map((c) => `Riders: ${c}`), ...DRIVER_CAPABILITIES.map((c) => `Drivers: ${c}`)],
            publisher: { '@id': `${origin}/#organization` },
            isPartOf: { '@id': `${origin}/#website` },
          },
        ],
      };
      const jsonld =
        path === '/'
          ? { '@context': 'https://schema.org', '@graph': [organizationLd(origin, staticPage.description), websiteLd(origin), page] }
          : path === '/agent-connect'
            ? agentConnectLd
            : { '@context': 'https://schema.org', ...page };
      html = injectHead(html, {
        title: staticPage.title,
        description: staticPage.description,
        url: canonical,
        image: absUrl(origin, null),
        type: 'website',
        jsonld,
        noindex: staticPage.noindex,
        // Start the phone's main image (the first hero slide) downloading with
        // the HTML instead of after the app's script. File names mirror
        // heroImg('ride', 1000) in src/app/pages/Home.tsx.
        links:
          path === '/'
            ? [
                '<link rel="preload" as="image" href="/hero/home-ride-640.webp" imagesrcset="/hero/home-ride-640.webp 640w, /hero/home-ride-1200.webp 1000w" imagesizes="(max-width: 1000px) 100vw, 46vw" fetchpriority="high" />',
              ]
            : undefined,
      });
      html = injectRoot(html, renderStatic(staticPage));
      return finish();
    }

    if (path === '/blog') {
      // A shared REGULARS story: /blog?story=<slug>. The Regulars is a section of
      // the blog index rather than its own route, so a plain link previews as the
      // generic blog card — the reader sees the CBL logo instead of the storyteller
      // and their photo, on a section built to be shared (Keith, 2026-08-24).
      // Same shape as /directory?listing=<id>. An unknown slug falls straight
      // through to the normal blog card below.
      //
      // Hardcoded because these testimonials live in Blog.tsx, not the database.
      // If a second story is added there, add it here too — or move both to a
      // table, which is the right call once there are more than two or three.
      const story = (url.searchParams.get('story') || '').trim().toLowerCase();
      const STORIES: Record<string, { title: string; description: string; image: string }> = {
        'the-regulars': {
          title:
            '"It\u2019s the difference between ordering a ride and having a guy." \u2014 Brad, Coughlin\u2019s Law',
          description:
            'Brad manages Coughlin\u2019s Law Kitchen & Brewpub in Pittsburgh. A driver handed him a QR code, and now he has the same independent driver scheduled around his shifts. The Regulars: riders and drivers in their own words, unedited.',
          image: '/blog/regulars/brad-coughlins.jpg',
        },
      };
      const s = STORIES[story];
      if (s) {
        const canonical = `${origin}/blog?story=${encodeURIComponent(story)}`;
        html = injectHead(html, {
          title: `${s.title} | City Bucket List`,
          description: s.description,
          url: canonical,
          image: absUrl(origin, s.image),
          type: 'article',
        });
        html = injectRoot(
          html,
          `<main><p>The Regulars \u00b7 riders &amp; independent drivers, unedited</p><h1>${esc(s.title)}</h1><p>${esc(s.description)}</p></main>`,
        );
        return finish();
      }

      const r = await fetch(
        `${SUPABASE_URL}/rest/v1/blog_posts?select=slug,title,subtitle,excerpt,city,author_name,hero_image,published_at&status=eq.published&order=featured.desc,published_at.desc`,
        { headers: sbHeaders },
      );
      const posts: Post[] = r.ok ? await r.json() : [];
      const title = 'CBL Blog: City Experiences Told by Locals';
      const description =
        'Honest city stories from the independent drivers and riders who know the place: getting around, travels, eats and drinks, and attractions.';
      html = injectHead(html, {
        title,
        description,
        url: `${origin}/blog`,
        image: absUrl(origin, posts[0]?.hero_image),
        type: 'website',
        jsonld: {
          '@context': 'https://schema.org',
          '@type': 'Blog',
          '@id': `${origin}/blog#blog`,
          name: 'CBL Blog',
          description,
          url: `${origin}/blog`,
          publisher: { '@id': `${origin}/#organization` },
          blogPost: posts.slice(0, 20).map((p) => ({
            '@type': 'BlogPosting',
            headline: plainTitle(p.title),
            url: `${origin}/blog/${p.slug}`,
            ...(p.published_at ? { datePublished: p.published_at } : {}),
          })),
        },
      });
      const cards = posts
        .map(
          (p) =>
            `<article><a href="/blog/${esc(p.slug)}"><h2>${esc(plainTitle(p.title))}</h2></a>${p.subtitle ? `<p>${esc(p.subtitle)}</p>` : ''}${p.excerpt ? `<p>${esc(p.excerpt)}</p>` : ''}<p>${esc(p.author_name || '')}${p.city ? ` · ${esc(p.city)}` : ''}</p></article>`,
        )
        .join('\n');
      html = injectRoot(html, `<main><p>where the locals go</p><h1>CBL Blog</h1><p>${esc(description)}</p>${cards}</main>`);
      return finish();
    }

    if (path === '/directory') {
      // One shared listing: /directory?listing=<id>. Anything else — a bad id,
      // an expired post, a driver whose membership lapsed — falls straight
      // through to the generic directory card below rather than erroring.
      const lid = (url.searchParams.get('listing') || '').trim();
      if (/^[0-9]{1,18}$/.test(lid)) {
        const r = await fetch(
          `${SUPABASE_URL}/rest/v1/directory_listings?select=id,title,description,category,price,price_type,city,state,nationwide,photos,posted_by_name,driver_referral_code,driver_ad&id=eq.${lid}&limit=1`,
          { headers: sbHeaders },
        );
        const rows: Listing[] = r.ok ? await r.json() : [];
        const listing = rows[0];
        if (listing) {
          const canonical = `${origin}/directory?listing=${lid}`;
          const card = listingCard(listing);
          const image = listingImage(origin, listing);
          html = injectHead(html, {
            title: card.title,
            description: card.description,
            url: canonical,
            image,
            type: 'website',
            jsonld: listingJsonLd(canonical, image, card, listing),
          });
          html = injectRoot(html, renderListing(listing, card, image));
          return finish();
        }
      }

      const title = 'Local Directory: Classifieds & Deals | City Bucket List';
      const description =
        'Browse local classifieds, independent driver posts, rider requests, shopping and member coupons near you. Free to browse; sign in to post.';
      const sections = ['Classifieds', 'Driver Posts', 'Rider Requests', 'Shopping', 'Coupons & Offers'];
      const jsonld = {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title,
        description,
        url: `${origin}/directory`,
        mainEntity: {
          '@type': 'ItemList',
          name: 'Directory sections',
          itemListElement: sections.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s })),
        },
      };
      html = injectHead(html, {
        title,
        description,
        url: `${origin}/directory`,
        image: absUrl(origin, null),
        type: 'website',
        jsonld,
      });
      const list = sections.map((s) => `<li>${esc(s)}</li>`).join('');
      html = injectRoot(
        html,
        `<main><p>classifieds · drivers · riders · shopping · coupons</p><h1>Local Directory</h1><p>${esc(description)}</p><h2>Browse the directory</h2><ul>${list}</ul><p>Free to browse. Sign in to post. City Bucket List is a software-as-a-service platform.</p></main>`,
      );
      return finish();
    }

    if (path === '/attractions') {
      const title = 'Things To Do Near You | City Bucket List';
      const description =
        'Top-rated attractions near you: museums, parks, live music, sports and family fun, with real ratings. In Pittsburgh, start with Phipps and the Incline.';
      // Representative, stable attractions so crawlers/AI engines get real entity
      // content (live visitors get results near their own location via the SPA).
      const spots = [
        'Phipps Conservatory and Botanical Gardens',
        'The Andy Warhol Museum',
        'Point State Park',
        'Carnegie Museum of Natural History',
        'Duquesne Incline',
        'National Aviary',
        'Pittsburgh Zoo & Aquarium',
        'Kennywood',
      ];
      const jsonld = {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title,
        description,
        url: `${origin}/attractions`,
        mainEntity: {
          '@type': 'ItemList',
          name: 'Top-rated attractions near you',
          itemListElement: spots.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s })),
        },
      };
      html = injectHead(html, {
        title,
        description,
        url: `${origin}/attractions`,
        image: absUrl(origin, null),
        type: 'website',
        jsonld,
      });
      const list = spots.map((s) => `<li>${esc(s)}</li>`).join('');
      html = injectRoot(
        html,
        `<main><p>real attractions · near you</p><h1>Attractions Near You</h1><p>${esc(description)}</p><h2>Top-rated things to do</h2><ul>${list}</ul><p>Book a private CBL ride to any attraction. City Bucket List is a software-as-a-service platform — schedule a ride with an independent driver you already know.</p></main>`,
      );
      return finish();
    }

    const m = path.match(/^\/blog\/([^/]+)$/);
    if (m) {
      const slug = decodeURIComponent(m[1]);
      const r = await fetch(
        `${SUPABASE_URL}/rest/v1/blog_posts?select=*&status=eq.published&slug=eq.${encodeURIComponent(slug)}&limit=1`,
        { headers: sbHeaders },
      );
      const rows: Post[] = r.ok ? await r.json() : [];
      const post = rows[0];
      if (!post) {
        // Only a definite "no such post" is a 404. If Supabase itself failed,
        // serve the plain shell with 200 rather than tell Google a real post is gone.
        if (!r.ok) return finish();
        html = injectHead(html, {
          title: 'Story not found | CBL Blog',
          description: 'This story is not on the CBL Blog. Browse the latest stories from the locals.',
          url: `${origin}/blog`,
          image: absUrl(origin, null),
          type: 'website',
          noindex: true,
        });
        return finish(404);
      }
      // The other published posts, for the "Keep exploring" links. A failure
      // here only drops those links.
      let all: Post[] = [];
      try {
        const lr = await fetch(
          `${SUPABASE_URL}/rest/v1/blog_posts?select=slug,title,vertical,city,published_at&status=eq.published&order=featured.desc,published_at.desc`,
          { headers: sbHeaders },
        );
        all = lr.ok ? await lr.json() : [];
      } catch (_e) {
        all = [];
      }
      const title = postTitle(post);
      const description = clampDescription(post.seo_description || post.excerpt || post.subtitle || '');
      html = injectHead(html, {
        title,
        description,
        url: `${origin}/blog/${post.slug}`,
        image: absUrl(origin, post.hero_image),
        type: 'article',
        jsonld: articleJsonLd(origin, post),
      });
      html = injectRoot(html, renderPost(origin, post, pickRelated(Array.isArray(all) ? all : [], post)));
      return finish();
    }
    } catch (_err) {
      // On any failure, fall through and serve the untouched SPA shell.
    }
    return finish();
  } catch (_err) {
    return fallbackRes;
  }
}
