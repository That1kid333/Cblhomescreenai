import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ShareBar } from '../components/ShareBar';
import { AdSlot, AD_SLOTS } from '../components/AdSlot';
import { getPublishedPosts, getLikeCounts, subscribeEmail, submitStory, type BlogCard, type StorySubmission , plainTitle } from '../lib/blog';
import { useAuth } from '../lib/auth';
import keithPhoto from '../../assets/cbl-keith.png';
import justinPhoto from '../../assets/cbl-justin.png';

/**
 * Blog — Keith's approved "CBL Blog Desktop" design (Claude Design · CBL Website
 * 2026), restored from git 485f6ff and WIRED TO THE REAL BACKEND: the hero,
 * sticky category rail, featured spotlight, card grid, and newsletter strip are
 * his; the posts now come live from `blog_posts` (lib/blog.ts) with like counts,
 * and every card links to the /blog/:slug post page. Category tabs are derived
 * from the verticals actually present so there are no empty tabs (expand to the
 * full fixed set — Good Eats / Flight Deals / Places to Stay, etc. — as content
 * grows into them). Scoped under `.cbl-blog`.
 */

const DISPLAY = "'myriad-pro','Source Sans 3',sans-serif";
const ITALIC = "'Playfair Display',serif";
const MONO = "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace";
const MAP_BG = '/eats/imagery/cbl-map-backdrop.jpg';

type CatDef = { key: string; label: string; Icon: (p: { s?: number }) => JSX.Element };
type Card = {
  slug: string;
  cat: string;
  cats: string[];
  catLabel: string;
  title: string;
  excerpt: string;
  author: string;
  avatar: string;
  date: string;
  city: string;
  img: string;
  featured: boolean;
  likes: number;
};

const BLOG_CSS = `
.cbl-blog { background:#0A0A0A; color:#fff; font-family:${DISPLAY}; -webkit-font-smoothing:antialiased; min-height:100vh; overflow-x:clip; }
.cbl-blog *,.cbl-blog *::before,.cbl-blog *::after { box-sizing:border-box; margin:0; padding:0; }
.cbl-blog a { color:inherit; text-decoration:none; }
.cbl-blog button { font-family:inherit; cursor:pointer; }

@keyframes cbl-pulse { 0%,100%{opacity:1;transform:scale(1);} 50%{opacity:.45;transform:scale(.85);} }
@keyframes cbl-reveal { from{opacity:0;transform:translateY(14px);} to{opacity:1;transform:translateY(0);} }

/* Hero band */
.cbl-blog .hero {
  position:relative; overflow:hidden;
  background:
    linear-gradient(180deg, rgba(10,10,10,.25) 0%, rgba(10,10,10,.55) 45%, rgba(10,10,10,.92) 90%, #0A0A0A 100%),
    url('${MAP_BG}') center top / cover no-repeat;
  padding:22px 48px 16px;
}
.cbl-blog .hero-inner { display:grid; grid-template-columns:1fr; gap:0; align-items:start; max-width:1280px; margin:0 auto; position:relative; z-index:2; }
.cbl-blog .hero-streams { position:absolute; inset:0; z-index:1; pointer-events:none; }
.cbl-blog .eyebrow {
  display:inline-flex; align-items:center; gap:10px;
  font-family:${MONO}; font-size:12px; letter-spacing:.14em; color:#fff; font-weight:700;
  text-transform:lowercase; margin-bottom:10px;
}
.cbl-blog .eyebrow::before { content:''; width:8px; height:8px; border-radius:50%; background:#C99742; animation:cbl-pulse 2.4s ease-in-out infinite; }
.cbl-blog h1.hero-title {
  font-family:${DISPLAY}; font-weight:900; font-size:clamp(64px,7.4vw,108px);
  line-height:.9; letter-spacing:-.02em; text-transform:uppercase;
  display:flex; align-items:center; gap:28px; flex-wrap:nowrap; margin:0;
  position:relative;
}
/* Desktop/tablet: float the icon so it doesn't inflate the title row — the
   eyebrow/title/subtitle/lede line up with the Affiliates & About heroes.
   Below 721px the mobile rule positions the icon instead. */
@media (min-width:721px){
  .cbl-blog h1.hero-title .blog-icon {
    position:absolute; right:0; top:50%; transform:translateY(-50%);
  }
}
.cbl-blog h1.hero-title .title-stack { display:flex; flex-direction:column; gap:2px; align-items:flex-start; }
.cbl-blog h1.hero-title .h1-main { color:#fff; white-space:nowrap; position:relative; }
.cbl-blog .hero-subtitle {
  display:flex; align-items:baseline; gap:14px; flex-wrap:wrap;
  font-family:${DISPLAY}; font-weight:900; font-size:clamp(28px,3vw,44px);
  text-transform:uppercase; letter-spacing:-.005em; line-height:1; color:#fff;
}
.cbl-blog .hero-subtitle .it { font-family:${ITALIC}; font-style:italic; font-weight:600; color:#C99742; text-transform:none; letter-spacing:0; font-size:.82em; }
.cbl-blog h1.hero-title .blog-icon { flex-shrink:0; width:220px; height:180px; display:flex; align-items:center; justify-content:center; opacity:.92; }
.cbl-blog h1.hero-title .blog-icon svg { width:100%; height:100%; }
.cbl-blog .hero p.lede { margin-top:14px; max-width:620px; font-size:16px; line-height:1.45; color:#B8B8B8; }

/* Filter rail */
.cbl-blog .filters {
  position:sticky; top:0; z-index:20;
  background:rgba(10,10,10,.94); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px);
  border-bottom:1px solid rgba(255,255,255,.06); padding:8px 48px 0;
}
.cbl-blog .filters-inner { max-width:1280px; margin:0 auto; display:flex; align-items:center; gap:20px; }
.cbl-blog .cat-row { flex:1; min-width:0; display:flex; gap:6px; padding-bottom:8px; border-bottom:1px solid rgba(255,255,255,.06); overflow-x:auto; scrollbar-width:none; }

/* Keyword search */
.cbl-blog .search { flex:none; position:relative; display:flex; align-items:center; }
.cbl-blog .search .mag { position:absolute; left:15px; display:flex; color:#8a8a8a; pointer-events:none; }
.cbl-blog .search input {
  width:216px; background:#141414; border:1px solid rgba(255,255,255,.10); border-radius:999px;
  padding:10px 34px 10px 40px; font-family:${MONO}; font-size:13px; letter-spacing:.02em; color:#fff; outline:0;
  transition:border-color .2s, width .25s ease, background .2s;
}
.cbl-blog .search input::placeholder { color:#666; }
.cbl-blog .search input:focus { border-color:#C99742; width:264px; background:#191919; }
.cbl-blog .search input::-webkit-search-cancel-button { -webkit-appearance:none; appearance:none; }
.cbl-blog .search .clear {
  position:absolute; right:8px; width:22px; height:22px; border:0; background:transparent; color:#888;
  font-size:16px; line-height:1; border-radius:50%; display:flex; align-items:center; justify-content:center;
}
.cbl-blog .search .clear:hover { color:#C99742; background:rgba(201,151,66,.12); }
.cbl-blog .cat-row::-webkit-scrollbar { display:none; }
.cbl-blog .cat-btn {
  flex-shrink:0; background:transparent; border:0; color:#888; padding:6px 22px 10px;
  display:flex; flex-direction:column; align-items:center; gap:6px;
  font-family:${DISPLAY}; font-weight:900; font-size:17px; letter-spacing:.14em;
  text-transform:uppercase; transition:color .2s; border-bottom:3px solid transparent; margin-bottom:-1px;
}
.cbl-blog .cat-btn .ic { width:38px; height:38px; color:#fff; opacity:.9; transition:opacity .2s,color .2s; display:flex; align-items:center; justify-content:center; }
.cbl-blog .cat-btn:hover { color:#B8B8B8; }
.cbl-blog .cat-btn:hover .ic { opacity:1; }
.cbl-blog .cat-btn.active { color:#B8B8B8; border-bottom-color:#C99742; }
.cbl-blog .cat-btn.active .ic { opacity:1; color:#fff; }

/* Section frame */
.cbl-blog section.band { padding:36px 48px 56px; }
.cbl-blog section.band.tight { padding:28px 48px 36px; }
.cbl-blog .band-inner { max-width:1280px; margin:0 auto; }
/* ── The Regulars: rider + driver testimonials ─────────────────────────────
   Real words, run unedited. Brad's quote is approved by him and must render
   character for character — do not tighten, correct or "improve" it. The
   attribution is first name only: he approved that wording and did not give a
   surname, so one must never be added or inferred. */
.cbl-blog .regulars .head-row { display:flex; align-items:flex-start; justify-content:space-between; gap:24px; flex-wrap:wrap; margin-bottom:28px; }
.cbl-blog .regulars .count { font-family:${MONO}; font-size:10px; letter-spacing:.16em; text-transform:uppercase; color:#C99742; border:1px solid rgba(201,151,66,.35); border-radius:999px; padding:6px 14px; white-space:nowrap; }
.cbl-blog .regulars .sub { color:#A8A8A8; font-size:15px; line-height:1.6; max-width:66ch; text-wrap:pretty; }

.cbl-blog .featured-story { display:grid; grid-template-columns:minmax(0,380px) minmax(0,1fr); gap:0; background:#0A0A0A; border:1px solid #232323; border-radius:18px 0 18px 0; overflow:hidden; }
.cbl-blog .featured-story .shot { position:relative; background:#000; border-right:1px solid #232323; display:flex; flex-direction:column; }
.cbl-blog .featured-story .shot .photo { aspect-ratio:4/5; width:100%; object-fit:cover; display:block; }
.cbl-blog .featured-story .tag,
.cbl-blog .featured-story .city-chip { position:absolute; top:14px; font-family:${MONO}; font-size:9px; letter-spacing:.14em; text-transform:uppercase; padding:5px 10px; border-radius:999px; z-index:2; }
.cbl-blog .featured-story .tag { left:14px; background:#C99742; color:#000; font-weight:700; }
.cbl-blog .featured-story .city-chip { right:14px; background:rgba(0,0,0,.62); color:#fff; border:1px solid rgba(255,255,255,.22); }
.cbl-blog .featured-story .whodat { padding:16px 20px 18px; border-top:1px solid #232323; }
.cbl-blog .featured-story .whodat .name { font-family:${DISPLAY}; font-weight:900; font-size:22px; text-transform:uppercase; letter-spacing:-.022em; color:#fff; }
.cbl-blog .featured-story .whodat .role { color:#A8A8A8; font-size:13px; line-height:1.4; margin-top:2px; }
.cbl-blog .featured-story .whodat .meta { display:flex; gap:8px; margin-top:10px; flex-wrap:wrap; }
.cbl-blog .featured-story .whodat .meta span { font-family:${MONO}; font-size:9px; letter-spacing:.14em; text-transform:uppercase; color:#8A8A8A; border:1px solid #232323; border-radius:999px; padding:4px 9px; }

.cbl-blog .featured-story .quote { padding:30px 32px 28px; display:flex; flex-direction:column; }
.cbl-blog .featured-story .mark { font-family:${ITALIC}; font-style:italic; font-size:56px; line-height:.7; color:rgba(201,151,66,.42); }
.cbl-blog .featured-story .pull { font-family:${ITALIC}; font-style:italic; font-weight:600; font-size:clamp(22px,2.6vw,30px); line-height:1.28; color:#C99742; margin:10px 0 18px; text-wrap:pretty; }
.cbl-blog .featured-story .body-quote p { color:#E6E6E6; font-size:15px; line-height:1.68; margin-bottom:13px; text-wrap:pretty; }
.cbl-blog .featured-story .attrib { margin-top:auto; padding-top:18px; border-top:1px solid #232323; display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap; }
.cbl-blog .featured-story .attrib .who { color:#A8A8A8; font-size:13px; }
.cbl-blog .featured-story .attrib .who b { color:#fff; }
.cbl-blog .featured-story .verified { display:inline-flex; align-items:center; gap:6px; font-family:${MONO}; font-size:9px; letter-spacing:.14em; text-transform:uppercase; color:#4DBF66; white-space:nowrap; }
.cbl-blog .featured-story .verified::before { content:''; width:6px; height:6px; border-radius:50%; background:#4DBF66; }

/* The spot he runs — now INSIDE the story card, sitting under the attribution
   and filling the space the quote leaves rather than forming a second card. */
.cbl-blog .featured-story .spot { margin-top:20px; padding:16px 18px 15px; background:#0A0A0A; border:1px solid #232323; border-radius:12px 0 12px 0; display:flex; flex-direction:column; gap:9px; }
.cbl-blog .featured-story .spot .spot-head { display:flex; align-items:baseline; justify-content:space-between; gap:14px; flex-wrap:wrap; }
.cbl-blog .featured-story .spot .spot-label { font-family:${MONO}; font-size:9.5px; letter-spacing:.16em; text-transform:uppercase; color:#C99742; white-space:nowrap; }
.cbl-blog .featured-story .spot .spot-rating { font-family:${MONO}; font-size:10.5px; letter-spacing:.08em; color:#8A8A8A; white-space:nowrap; font-variant-numeric:tabular-nums; }
.cbl-blog .featured-story .spot .spot-rating b { color:#C99742; font-size:12px; }
.cbl-blog .featured-story .spot .biz { color:#A8A8A8; font-size:14px; line-height:1.6; text-wrap:pretty; }
.cbl-blog .featured-story .spot .biz b { color:#fff; }
.cbl-blog .featured-story .spot .dish { color:#C99742; font-style:italic; }
.cbl-blog .featured-story .spot .spot-more { align-self:flex-start; margin-top:2px; font-family:${MONO}; font-size:10px; letter-spacing:.14em; text-transform:uppercase; color:#C99742; text-decoration:none; padding:7px 13px; border:1px solid rgba(201,151,66,.42); border-radius:8px 0 8px 0; transition:background .18s ease, border-color .18s ease; }
.cbl-blog .featured-story .spot .spot-more:hover { background:rgba(201,151,66,.12); border-color:#C99742; }
.cbl-blog .featured-story .spot .spot-more:focus-visible { outline:2px solid #C99742; outline-offset:3px; }
/* The share row lives inside the quote column now, so it takes that column's
   rhythm rather than ShareBar's own page-level bottom margin. */
.cbl-blog .featured-story .quote .cbl-share { margin:18px 0 0; }
.cbl-blog .featured-story .quote .cbl-share-native { margin:18px 0 0; }
@media (prefers-reduced-motion: reduce) { .cbl-blog .featured-story .spot .spot-more { transition:none; } }

.cbl-blog .slots { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:16px; }
.cbl-blog .slot { border:1px dashed #2E2E2E; border-radius:14px 0 14px 0; padding:22px; background:rgba(255,255,255,.012); }
.cbl-blog .slot .kicker { font-family:${MONO}; font-size:9px; letter-spacing:.16em; text-transform:uppercase; color:#6A6A6A; margin-bottom:10px; }
.cbl-blog .slot h4 { font-family:${DISPLAY}; font-weight:900; font-size:20px; line-height:1.05; text-transform:uppercase; letter-spacing:-.022em; color:#3E3E3E; }
.cbl-blog .slot .ghost { display:flex; flex-direction:column; gap:7px; margin:16px 0 18px; }
.cbl-blog .slot .ghost i { display:block; height:7px; border-radius:4px; background:#1C1C1C; }
.cbl-blog .slot .ghost i:nth-child(2) { width:88%; }
.cbl-blog .slot .ghost i:nth-child(3) { width:62%; }
.cbl-blog .slot .foot { font-family:${MONO}; font-size:9px; letter-spacing:.14em; text-transform:uppercase; color:#5A5A5A; }

.cbl-blog .regulars-cta { display:flex; align-items:center; justify-content:space-between; gap:22px; flex-wrap:wrap; margin-top:18px; padding:22px 24px; background:#0A0A0A; border:1px solid #232323; border-radius:14px 0 14px 0; }
.cbl-blog .regulars-cta .t { font-family:${DISPLAY}; font-weight:900; font-size:clamp(20px,2.4vw,26px); text-transform:uppercase; letter-spacing:-.022em; color:#fff; }
.cbl-blog .regulars-cta .t span { font-family:${ITALIC}; font-style:italic; font-weight:600; color:#C99742; text-transform:none; letter-spacing:0; margin-left:9px; }
.cbl-blog .regulars-cta .s { color:#A8A8A8; font-size:14px; line-height:1.6; max-width:60ch; margin-top:7px; text-wrap:pretty; }
.cbl-blog .regulars-cta .btn { flex-shrink:0; background:#C99742; color:#000; border:0; padding:13px 26px; border-radius:999px; font-family:${DISPLAY}; font-weight:900; font-size:12px; letter-spacing:.14em; text-transform:uppercase; white-space:nowrap; }
.cbl-blog .regulars-cta .btn:hover { background:#DDB15F; }

@media (max-width:820px){
  .cbl-blog .featured-story { grid-template-columns:1fr; }
  .cbl-blog .featured-story .shot { border-right:0; border-bottom:1px solid #232323; }
  .cbl-blog .slots { grid-template-columns:1fr; }
  .cbl-blog .featured-story .quote { padding:24px 20px; }
}

.cbl-blog .section-eyebrow { font-family:${MONO}; font-size:12px; color:#C99742; letter-spacing:.18em; text-transform:uppercase; display:inline-flex; align-items:center; gap:10px; margin-bottom:12px; }
.cbl-blog .section-eyebrow::before { content:''; width:28px; height:1px; background:#C99742; }
.cbl-blog .section-h2 { font-family:${DISPLAY}; font-weight:900; font-size:clamp(40px,4.6vw,64px); line-height:.95; letter-spacing:-.01em; text-transform:uppercase; margin-bottom:8px; }
.cbl-blog .section-h2 .it { font-family:${ITALIC}; font-style:italic; color:#C99742; font-weight:600; text-transform:none; font-size:.6em; margin-left:8px; }
.cbl-blog .section-head { display:flex; justify-content:space-between; align-items:flex-end; margin-bottom:24px; gap:24px; flex-wrap:wrap; }
.cbl-blog .section-head .count { font-family:${MONO}; font-size:11px; letter-spacing:.14em; color:#8a8a8a; text-transform:uppercase; }
.cbl-blog .section-head .count b { color:#C99742; }

/* Featured spotlight */
.cbl-blog .spotlight { display:grid; grid-template-columns:1.1fr 1fr; background:linear-gradient(135deg,#141414,#0c0c0c); border:1px solid rgba(201,151,66,.25); border-radius:24px 0 24px 0; overflow:hidden; margin-bottom:24px; transition:border-color .3s; }
.cbl-blog .spotlight:hover { border-color:rgba(201,151,66,.5); }
.cbl-blog .spotlight .shot { min-height:320px; position:relative; background-size:cover; background-position:center; }
.cbl-blog .spotlight .shot::after { content:''; position:absolute; inset:0; background:linear-gradient(180deg,rgba(10,10,10,0) 40%,rgba(10,10,10,.65)); }
.cbl-blog .spotlight .shot .cat-pill { position:absolute; top:20px; left:20px; z-index:2; font-family:${MONO}; font-size:10px; letter-spacing:.18em; text-transform:uppercase; color:#C99742; background:rgba(0,0,0,.7); padding:6px 12px; border-radius:4px; border:1px solid rgba(201,151,66,.5); backdrop-filter:blur(6px); }
.cbl-blog .spotlight .text { padding:32px 38px; display:flex; flex-direction:column; gap:14px; }
.cbl-blog .spotlight .kicker { display:inline-flex; align-items:center; gap:10px; font-family:${MONO}; font-size:11px; color:#C99742; letter-spacing:.18em; text-transform:uppercase; }
.cbl-blog .spotlight .kicker::before { content:''; width:22px; height:1px; background:#C99742; }
.cbl-blog .spotlight h3 { font-family:${DISPLAY}; font-weight:900; font-size:48px; line-height:.95; letter-spacing:-.01em; text-transform:uppercase; text-wrap:balance; }
.cbl-blog .spotlight h3 .it { font-family:${ITALIC}; font-style:italic; color:#C99742; font-weight:600; text-transform:none; font-size:.55em; display:block; margin-top:4px; }
.cbl-blog .spotlight p { color:#B8B8B8; font-size:15px; line-height:1.6; max-width:58ch; text-wrap:pretty; }
.cbl-blog .spotlight .byline { display:flex; align-items:center; gap:12px; margin-top:4px; flex-wrap:wrap; }
.cbl-blog .spotlight .byline .avatar { width:36px; height:36px; border-radius:50%; background-size:cover; background-position:center; border:1.5px solid #C99742; flex-shrink:0; }
.cbl-blog .spotlight .byline .author { font-family:${DISPLAY}; font-weight:900; font-size:15px; text-transform:uppercase; letter-spacing:.04em; }
.cbl-blog .spotlight .byline .meta { font-family:${MONO}; font-size:10px; color:#888; letter-spacing:.12em; text-transform:uppercase; }
.cbl-blog .spotlight .actions { display:flex; gap:12px; margin-top:8px; align-items:center; }
.cbl-blog .spotlight .cta { background:#C99742; border:0; color:#000; padding:14px 24px; border-radius:999px; font-family:${DISPLAY}; font-weight:800; font-size:13px; letter-spacing:.12em; text-transform:uppercase; }
.cbl-blog .spotlight .cta:hover { background:#DDB15F; }
.cbl-blog .spotlight .likes { font-family:${MONO}; font-size:12px; color:#C99742; letter-spacing:.06em; }

/* Blog cards grid */
.cbl-blog .posts-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:24px; }
/* One ad under the story cards, in its own reserved box: never inside or on
   top of a card, a button or the filters. */
.cbl-blog .cbl-ad { margin:40px auto 0; max-width:970px; clear:both; }
.cbl-blog .cbl-ad-box { position:relative; width:100%; overflow:hidden; --ad-h:250px; }
.cbl-blog .cbl-ad-box::before { content:''; display:block; height:var(--ad-h); }
.cbl-blog .cbl-ad-label { font-family:ui-monospace, SFMono-Regular, Menlo, monospace; font-size:10px; letter-spacing:.14em; text-transform:uppercase; color:#6a6a6a; margin-bottom:6px; }
.cbl-blog .post { background:#141414; border:1px solid rgba(255,255,255,.08); border-radius:18px 0 18px 0; overflow:hidden; display:flex; flex-direction:column; transition:transform .35s,border-color .35s; animation:cbl-reveal .6s cubic-bezier(.2,.8,.2,1) both; }
.cbl-blog .post:hover { transform:translateY(-4px); border-color:rgba(201,151,66,.45); }
.cbl-blog .post .img { aspect-ratio:5/3.4; background-size:cover; background-position:center; position:relative; }
.cbl-blog .post .img::after { content:''; position:absolute; inset:0; background:linear-gradient(180deg,rgba(10,10,10,0) 40%,rgba(10,10,10,.55)); }
.cbl-blog .post .cat-pill { position:absolute; top:14px; left:14px; font-family:${MONO}; font-size:10px; letter-spacing:.14em; text-transform:uppercase; color:#C99742; background:rgba(0,0,0,.65); padding:5px 10px; border-radius:4px; border:1px solid rgba(201,151,66,.4); backdrop-filter:blur(6px); z-index:2; }
.cbl-blog .post .read-time { position:absolute; top:14px; right:14px; font-family:${MONO}; font-size:10px; letter-spacing:.12em; color:#fff; background:rgba(0,0,0,.6); padding:5px 8px; border-radius:4px; border:1px solid rgba(255,255,255,.15); backdrop-filter:blur(6px); z-index:2; }
.cbl-blog .post .body { padding:20px 22px; display:flex; flex-direction:column; gap:8px; flex:1; }
.cbl-blog .post h3 { font-family:${DISPLAY}; font-weight:900; font-size:24px; line-height:1.05; letter-spacing:-.005em; text-transform:uppercase; text-wrap:balance; }
.cbl-blog .post .excerpt { font-size:13.5px; line-height:1.55; color:#A8A8A8; flex:1; }
.cbl-blog .post .byline { display:flex; align-items:center; gap:10px; padding-top:12px; margin-top:auto; border-top:1px solid rgba(255,255,255,.06); }
.cbl-blog .post .byline .avatar { width:28px; height:28px; border-radius:50%; background-size:cover; background-position:center; border:1.5px solid rgba(201,151,66,.5); flex-shrink:0; }
.cbl-blog .post .byline .meta { flex:1; display:flex; flex-direction:column; }
.cbl-blog .post .byline .author { font-family:${DISPLAY}; font-weight:800; font-size:13px; text-transform:uppercase; letter-spacing:.04em; line-height:1; }
.cbl-blog .post .byline .date { font-family:${MONO}; font-size:10px; color:#888; letter-spacing:.12em; text-transform:uppercase; margin-top:3px; }
.cbl-blog .post .byline .lk { font-family:${MONO}; font-size:11px; color:#C99742; letter-spacing:.04em; }
.cbl-blog .post .byline .arrow { color:#C99742; font-family:${DISPLAY}; font-weight:900; font-size:22px; line-height:1; }

/* Newsletter strip */
.cbl-blog .news-band { background: radial-gradient(ellipse at top right, rgba(201,151,66,.12), transparent 60%), linear-gradient(180deg,#0A0A0A 0%,#0F0F0F 100%); border-top:1px solid rgba(255,255,255,.06); border-bottom:1px solid rgba(255,255,255,.06); }
.cbl-blog .news-grid { display:grid; grid-template-columns:1.2fr 1fr; gap:56px; align-items:center; }
.cbl-blog .news-form { display:flex; gap:10px; max-width:460px; }
.cbl-blog .news-form input { flex:1; background:#141414; border:1px solid rgba(255,255,255,.10); border-radius:999px; padding:14px 20px; font-family:Inter,sans-serif; font-size:15px; color:#fff; outline:0; }
.cbl-blog .news-form input::placeholder { color:#555; }
.cbl-blog .news-form input:focus { border-color:#C99742; }
.cbl-blog .news-form button { background:#C99742; color:#000; border:0; padding:14px 28px; border-radius:999px; font-family:${DISPLAY}; font-weight:900; font-size:14px; letter-spacing:.14em; text-transform:uppercase; }
.cbl-blog .news-form button:hover { background:#DDB15F; }
.cbl-blog .news-form .hp { position:absolute; left:-9999px; width:1px; height:1px; opacity:0; }
.cbl-blog .news-done { font-family:${MONO}; font-size:14px; color:#4DBF66; letter-spacing:.02em; padding:14px 0; }
.cbl-blog .news-msg { font-family:${MONO}; font-size:12px; color:#e08a8a; margin-top:8px; }

/* Share your story band */
.cbl-blog .share-band { background:radial-gradient(ellipse at top left, rgba(201,151,66,.10), transparent 55%), linear-gradient(180deg,#0A0A0A,#0d0d0d); border-top:1px solid rgba(255,255,255,.06); }
.cbl-blog .share-grid { display:grid; grid-template-columns:1fr 1.05fr; gap:48px; align-items:start; }
.cbl-blog .share-copy p { color:#B0B0B0; font-size:15px; line-height:1.6; max-width:46ch; margin-top:10px; text-wrap:pretty; }
.cbl-blog .share-form { display:flex; flex-direction:column; gap:12px; background:#141414; border:1px solid rgba(201,151,66,.28); border-radius:24px 0 24px 0; padding:24px; position:relative; }
.cbl-blog .share-form .sf-row { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
.cbl-blog .share-form input, .cbl-blog .share-form select, .cbl-blog .share-form textarea { width:100%; background:#0A0A0A; border:1px solid rgba(255,255,255,.10); border-radius:12px; padding:12px 14px; color:#fff; font-family:${DISPLAY}; font-size:15px; outline:0; transition:border-color .15s; }
.cbl-blog .share-form textarea { resize:vertical; line-height:1.5; }
.cbl-blog .share-form input::placeholder, .cbl-blog .share-form textarea::placeholder { color:#666; }
.cbl-blog .share-form input:focus, .cbl-blog .share-form select:focus, .cbl-blog .share-form textarea:focus { border-color:#C99742; }
.cbl-blog .share-form select option { background:#141414; }
.cbl-blog .share-form .hp { position:absolute; left:-9999px; width:1px; height:1px; opacity:0; }
.cbl-blog .share-form button { margin-top:2px; background:#C99742; color:#000; border:0; border-radius:999px; padding:14px; font-family:${DISPLAY}; font-weight:900; font-size:14px; letter-spacing:.12em; text-transform:uppercase; }
.cbl-blog .share-form button:hover { background:#DDB15F; }
.cbl-blog .share-form button:disabled { opacity:.6; cursor:default; }
.cbl-blog .ref-nudge { font-size:12.5px; line-height:1.45; color:#DDB15F; background:rgba(201,151,66,.09); border-left:2px solid #C99742; border-radius:0 8px 8px 0; padding:9px 12px; }
.cbl-blog .ref-check { display:flex; align-items:flex-start; gap:9px; font-size:13px; color:#C7C7C7; line-height:1.4; cursor:pointer; }
.cbl-blog .ref-check input { width:16px; height:16px; margin-top:1px; accent-color:#C99742; flex-shrink:0; }
.cbl-blog .share-done .sd-cta { display:inline-block; margin-top:18px; background:#C99742; color:#000; padding:11px 22px; border-radius:999px; font-family:${DISPLAY}; font-weight:900; font-size:12px; letter-spacing:.1em; text-transform:uppercase; text-decoration:none; }
.cbl-blog .share-done .sd-cta:hover { background:#DDB15F; }
.cbl-blog .share-msg { font-family:${MONO}; font-size:12px; color:#e08a8a; }
.cbl-blog .share-done { background:#141414; border:1px solid rgba(77,191,102,.35); border-radius:24px 0 24px 0; padding:36px 28px; text-align:center; }
.cbl-blog .share-done .sd-check { width:52px; height:52px; margin:0 auto 14px; border-radius:50%; background:rgba(77,191,102,.12); border:1px solid rgba(77,191,102,.5); color:#4DBF66; font-size:24px; display:flex; align-items:center; justify-content:center; }
.cbl-blog .share-done h3 { font-family:${DISPLAY}; font-weight:900; font-size:22px; color:#fff; text-transform:uppercase; margin-bottom:8px; }
.cbl-blog .share-done p { color:#B0B0B0; font-size:14px; line-height:1.5; }

.cbl-blog .state { text-align:center; padding:70px 24px; color:#888; font-family:${MONO}; letter-spacing:.06em; }

/* Responsive */
@media (max-width:1100px) {
  .cbl-blog .hero { padding:22px 24px 16px; }
  .cbl-blog section.band { padding:36px 24px 48px; }
  .cbl-blog h1.hero-title .blog-icon { width:160px; height:130px; }
  .cbl-blog .posts-grid { grid-template-columns:repeat(2,1fr); }
  .cbl-blog .spotlight { grid-template-columns:1fr; }
  .cbl-blog .spotlight .shot { aspect-ratio:16/9; min-height:0; }
  .cbl-blog .news-grid { grid-template-columns:1fr; gap:24px; }
  .cbl-blog .share-grid { grid-template-columns:1fr; gap:24px; }
}
@media (max-width:720px) {
  .cbl-blog h1.hero-title { display:flex; flex-wrap:nowrap; position:relative; gap:0; align-items:flex-start; font-size:clamp(34px,11vw,44px); }
  .cbl-blog h1.hero-title .title-stack { min-width:0; flex:1; }
  .cbl-blog h1.hero-title .title-stack > span:first-child { display:block; padding-right:64px; }
  .cbl-blog h1.hero-title .blog-icon { display:flex; position:absolute; top:0; right:0; width:56px; height:44px; }
  .cbl-blog .hero-subtitle { flex-wrap:nowrap; white-space:nowrap; font-size:clamp(20px,5.4vw,27px); }
  .cbl-blog .eyebrow { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%; }
  .cbl-blog .eyebrow::before { display:inline-block; vertical-align:middle; margin-right:10px; }
  .cbl-blog .hero p.lede { font-size:16px; }
  .cbl-blog .posts-grid { grid-template-columns:1fr; }
  .cbl-blog .eyebrow, .cbl-blog .section-eyebrow, .cbl-blog .section-head .count { font-size:12px; }
  .cbl-blog .post h3 { font-size:23px; }
  .cbl-blog .post .excerpt { font-size:15px; line-height:1.6; }
  .cbl-blog .spotlight h3 { font-size:34px; }
  .cbl-blog .spotlight p { font-size:15px; line-height:1.6; }
  .cbl-blog .filters-inner { flex-wrap:wrap; gap:0; }
  .cbl-blog .cat-row { order:1; width:100%; }
  .cbl-blog .search { order:2; width:100%; padding:8px 0 10px; }
  .cbl-blog .search input, .cbl-blog .search input:focus { width:100%; }
  .cbl-blog .share-form .sf-row { grid-template-columns:1fr; }
  /* The .band mobile padding rule targets .band only; .band.tight (news + share
     bands) kept 48px side padding, and the subscribe form didn't stack — together
     they forced the newsletter grid wider than the viewport (heading, copy and the
     Subscribe button were clipped off the right edge). */
  .cbl-blog section.band.tight { padding-left:24px; padding-right:24px; }
  .cbl-blog .news-grid, .cbl-blog .news-grid > * { min-width:0; }
  .cbl-blog .news-form { flex-direction:column; max-width:none; }
  .cbl-blog .news-form button { width:100%; }
  /* Section/CTA header italic accent drops to its own line (no orphan first word). */
  .cbl-blog .section-h2 .it,
  .cbl-blog .cta-band h2 .it { display:block; margin-left:0; }
}
`;

/* ── Brand icons (viewBox 288×227.01, stroke-based) ── */
function BrandIcon({ paths, s = 32 }: { paths: ReactNode; s?: number }) {
  return (
    <svg width={s} height={s * (227.01 / 288)} viewBox="0 0 288 227.01" fill="none" stroke="currentColor" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
      {paths}
    </svg>
  );
}
const IconBlog = ({ s }: { s?: number }) => (
  <BrandIcon s={s} paths={<>
    <path d="M146.81,169.65c15.66,8.83,41.52,11.54,58.01,3.58,21.73,8.83,47.18,20.37,47.18,20.37l-17.3-34.63s22.84-8.16,18.09-39.58c0,0-4.07-23.61-27.16-29.46" />
    <path d="M45.35,183.91l17.3-34.63s-29.88-24.77-25.13-56.19c4.75-31.42,42.78-59.26,91.68-59.26s96.43,27.16,96.43,63.84-38.71,84.21-133.1,65.87c-21.73,8.83-47.18,20.37-47.18,20.37Z" />
    <circle cx="95.83" cy="99.4" r="9.47" fill="currentColor" stroke="none" />
    <circle cx="137.35" cy="99.4" r="9.47" fill="currentColor" stroke="none" />
    <circle cx="178.87" cy="99.4" r="9.47" fill="currentColor" stroke="none" />
  </>} />
);
const IconStays = ({ s }: { s?: number }) => (
  <BrandIcon s={s} paths={<>
    <rect x="47.43" y="115.99" width="193.15" height="74.01" />
    <line x1="47.43" y1="169.51" x2="240.57" y2="169.51" />
    <path d="M58.39,112.96v-45.6c0-17.4,27.37-25.75,85.61-25.75" />
    <path d="M229.61,112.96s0-28.2,0-45.6c0-17.4-27.37-25.75-85.61-25.75" />
    <line x1="58.39" y1="190" x2="58.39" y2="204.05" />
    <line x1="229.61" y1="190" x2="229.61" y2="204.05" />
    <path d="M83.44,115.99v-29.64c0-3.94,3.23-7.17,7.17-7.17h44.11c3.94,0,7.17,3.23,7.17,7.17v29.64" />
    <path d="M142.27,115.99v-29.38c0-4.08,3.34-7.42,7.42-7.42h47.78c4.08,0,7.42,3.34,7.42,7.42v29.38" />
  </>} />
);
const IconEats = ({ s }: { s?: number }) => (
  <BrandIcon s={s} paths={<>
    <path d="M125.23,129.43l-13-13-5.03,5.02c-3.43,3.43-9.09,3.35-12.63-.2l-40.55-40.55c-14.56-14.56-14.92-37.8-.81-51.91h0s73.32,73.32,73.32,73.32l15.17,15.17" />
    <path d="M156.6,132.18l50.43,50.43c4.08,4.08,4.18,10.58.23,14.53-3.95,3.95-10.46,3.85-14.53-.23l-51.01-51.01" />
    <path d="M245.13,63.97l-50.59,50.59c-5.93,5.93-15.54,5.93-21.46,0l-88.44,88.44c-3.81,3.81-9.99,3.81-13.8,0h0c-3.81-3.81-3.81-9.99,0-13.8l88.44-88.44c-5.93-5.93-5.93-15.54,0-21.46l50.59-50.59" />
    <line x1="221.36" y1="40.21" x2="179.37" y2="82.2" />
    <line x1="233.2" y1="52.04" x2="191.21" y2="94.03" />
  </>} />
);
const IconTransport = ({ s }: { s?: number }) => (
  <BrandIcon s={s} paths={<>
    <path d="M65.43,90.76l-13.2,21.57c-2.58,4.17-3.66,8.95-3.11,13.68l5.26,45.23h89.57" />
    <path d="M65.43,90.76s-5.61-4.85-14.17-6.07c-8.56-1.23-14.41-.33-15.46,2.94-1.27,3.97-6.98,12.74,7.38,13.23" />
    <path d="M145.89,57.11s-49.54-.65-59.55,4.11c-8.76,4.17-18.6,24.53-20.91,29.54" />
    <path d="M110.99,134.64s-12.2-.65-28.8-1.3c-16.6-.65-13.42-11.26-13.42-11.26" />
    <path d="M110.99,152.62h69.8" />
    <path d="M64.93,91.59s3.11,4.94,14.34,4.94h66.01" />
    <path d="M222.56,90.76l13.2,21.57c2.58,4.17,3.66,8.95,3.11,13.68l-5.26,45.23h-89.57" />
    <path d="M222.56,90.76s5.61-4.85,14.17-6.07c8.56-1.23,14.41-.33,15.46,2.94,1.27,3.97,6.98,12.74-7.38,13.23" />
    <path d="M142.11,57.11s49.54-.65,59.55,4.11c8.76,4.17,18.6,24.53,20.91,29.54" />
    <path d="M177,134.64s12.2-.65,28.8-1.3c16.6-.65,13.42-11.26,13.42-11.26" />
    <path d="M177,152.62h-69.8" />
    <path d="M223.07,91.59s-3.11,4.94-14.34,4.94h-66.01" />
  </>} />
);
const IconAttractions = ({ s }: { s?: number }) => (
  <BrandIcon s={s} paths={<>
    <circle cx="175.91" cy="51.34" r="16.21" />
    <circle cx="110.58" cy="82.5" r="16.21" />
    <path d="M175.91,17.05s-36.14,2.29-36.14,37.66,36.14,59.27,36.14,59.27c0,0,35.1-22.04,35.1-61.58,0-35.48-35.1-35.35-35.1-35.35Z" />
    <path d="M55.97,135.76c-1.34-6.16-1.51-9.88-1.51-16.44,0-44.47,32.42-81.37,74.91-88.35" />
    <path d="M221.73,74.85c7.51,13.1,11.81,28.29,11.81,44.48,0,8.08-1.07,15.91-3.08,23.36" />
    <path d="M153.24,153.53s23.41-25.05,29.69-24.84c8.98.3,41.25,30.53,41.25,30.53-14.05,31.07-43.87,49.64-80.18,49.64-38.46,0-71.25-24.25-83.93-58.29,0,0,33.97-36.62,42.62-36.59,5.39.02,7.83.64,24.11,16.8,16.28,16.16,63.57,61.36,63.57,61.36" />
  </>} />
);
const IconTravel = ({ s }: { s?: number }) => (
  <BrandIcon s={s} paths={<path d="M232.63,25.99c2.31,6.92-3.42,19.87-9.4,28.16-6.96,9.63-39.07,35.86-39.07,35.86l22.75,100.97-9.63,9.81-43.88-82.95-44.15,42.01,7.76,36.66-5.62,4.28-21.99-34.89-34.61-21.72,4.28-5.62,36.66,7.76,42.01-44.15L54.77,58.29l9.81-9.63,100.97,22.75s26.22-32.11,35.86-39.07c8.47-6.12,22.05-12.58,28.59-9.2,0,0,2.2,1.58,2.63,2.86Z" />} />
);

// Fixed topic set — advertises the blog's scope (the kinds of stories we post)
// even before every category has content. Post `vertical` values map onto these
// keys. Edit this list to change the topics shown in the rail.
// The brand's canonical category set — same as the site/app nav (Transportation,
// Travels, Eats & Drinks, Attractions). Everything stems from these; "Where the
// Locals Go" and "Perfect Saturdays" live as THEMES inside them (see the kicker),
// not as separate tabs. Keep this list in sync with the site/app categories.
const CATS: CatDef[] = [
  { key: 'ALL', label: 'All Posts', Icon: IconBlog },
  { key: 'TRANSPO', label: 'Transportation', Icon: IconTransport },
  { key: 'TRAVELS', label: 'Travels', Icon: IconTravel },
  { key: 'EATS', label: 'Eats & Drinks', Icon: IconEats },
  { key: 'ATTRACTIONS', label: 'Attractions', Icon: IconAttractions },
];

// A post's `vertical` (from blog_posts) maps to one of the brand categories above.
const VERTICAL_CAT: Record<string, string> = {
  transpo: 'TRANSPO',
  drivers: 'TRANSPO',
  riders: 'TRANSPO',
  travels: 'TRAVELS',
  flights: 'TRAVELS',
  stays: 'TRAVELS',
  eats: 'EATS',
  entertainment: 'ATTRACTIONS',
  events: 'ATTRACTIONS',
  attractions: 'ATTRACTIONS',
  itinerary: 'ATTRACTIONS',
};

// Cross-listing: a post's `tags` can place it in ADDITIONAL category tabs beyond
// the one its `vertical` implies. A New Orleans "where the locals go" story tagged
// 'travels' shows under Travels AND its vertical's tab (Attractions). Tag → category.
const TAG_CAT: Record<string, string> = {
  travels: 'TRAVELS', travel: 'TRAVELS', trip: 'TRAVELS', flights: 'TRAVELS', stays: 'TRAVELS', hotels: 'TRAVELS',
  attractions: 'ATTRACTIONS', attraction: 'ATTRACTIONS', 'things-to-do': 'ATTRACTIONS', entertainment: 'ATTRACTIONS', events: 'ATTRACTIONS',
  eats: 'EATS', 'eats-and-drinks': 'EATS', food: 'EATS', dining: 'EATS', drinks: 'EATS',
  transportation: 'TRANSPO', transpo: 'TRANSPO', drivers: 'TRANSPO', riders: 'TRANSPO', rideshare: 'TRANSPO',
};

// Maps a ?category= URL slug (from the CBL Blog nav dropdown) to a filter key.
const CATEGORY_PARAM: Record<string, string> = {
  all: 'ALL',
  transportation: 'TRANSPO',
  transpo: 'TRANSPO',
  travels: 'TRAVELS',
  eats: 'EATS',
  'eats-and-drinks': 'EATS',
  attractions: 'ATTRACTIONS',
};

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

function fmtDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  } catch {
    return '';
  }
}

function toCard(p: BlogCard, likes: number): Card {
  const catKey = VERTICAL_CAT[(p.vertical || '').toLowerCase()];
  const cat = catKey || 'ALL';
  // Every tab this post belongs to: its primary category (from `vertical`) plus any
  // categories named in its `tags` (cross-listing), so it can appear under more than
  // one tab. Falls back to ['ALL'] for uncategorized posts.
  const catSet = new Set<string>();
  if (catKey) catSet.add(catKey);
  for (const t of p.tags || []) {
    const tc = TAG_CAT[t.trim().toLowerCase()];
    if (tc) catSet.add(tc);
  }
  const cats = catSet.size ? [...catSet] : ['ALL'];
  // Pill shows the brand category (matches the rail); unmapped verticals fall
  // back to a title-cased label so the pill is never blank.
  const catLabel = (catKey && CATS.find((c) => c.key === catKey)?.label) || (p.vertical ? titleCase(p.vertical) : 'Story');
  return {
    slug: p.slug,
    cat,
    cats,
    catLabel,
    title: plainTitle(p.title),
    excerpt: p.excerpt || '',
    author: p.author_name || 'City Bucket List',
    avatar: authorAvatar(p.author_name),
    date: fmtDate(p.published_at),
    city: p.city || '',
    img: p.hero_image || MAP_BG,
    featured: !!p.featured,
    likes,
  };
}

function BlogIconHero() {
  return (
    <span className="blog-icon" aria-hidden="true">
      <svg viewBox="0 0 288 227.01" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M146.81,169.65c15.66,8.83,41.52,11.54,58.01,3.58,21.73,8.83,47.18,20.37,47.18,20.37l-17.3-34.63s22.84-8.16,18.09-39.58c0,0-4.07-23.61-27.16-29.46" />
        <path d="M45.35,183.91l17.3-34.63s-29.88-24.77-25.13-56.19c4.75-31.42,42.78-59.26,91.68-59.26s96.43,27.16,96.43,63.84-38.71,84.21-133.1,65.87c-21.73,8.83-47.18,20.37-47.18,20.37Z" />
        <circle cx="95.83" cy="99.4" r="9.47" fill="#fff" stroke="none" />
        <circle cx="137.35" cy="99.4" r="9.47" fill="#fff" stroke="none" />
        <circle cx="178.87" cy="99.4" r="9.47" fill="#fff" stroke="none" />
      </svg>
    </span>
  );
}

function Hero() {
  return (
    <section className="hero cbl-light-streams">
      {/* first child = dedicated streak layer (hosts 2 of the 4 light streams), under the copy */}
      <div className="hero-streams" aria-hidden="true" />
      <div className="hero-inner">
        <div className="eyebrow">What's on your bucket list?</div>
        <h1 className="hero-title">
          <span className="title-stack">
            <span className="h1-main">CBL Blog<span style={{ color: '#C99742' }}>.</span></span>
            <span className="hero-subtitle">
              <span>Field notes</span>
              <span className="it">from your city.</span>
            </span>
          </span>
          <BlogIconHero />
        </h1>
        <p className="lede">
          City experiences told by the people who actually know the place — the drivers and riders who
          live there. The spots worth your bucket list, one city at a time. New posts weekly.
        </p>
      </div>
    </section>
  );
}

function Filters({
  cats,
  cat,
  setCat,
  q,
  setQ,
}: {
  cats: CatDef[];
  cat: string;
  setCat: (v: string) => void;
  q: string;
  setQ: (v: string) => void;
}) {
  return (
    <div className="filters">
      <div className="filters-inner">
        <div className="cat-row" style={{ borderBottom: 0, paddingBottom: 12 }}>
          {cats.map((c) => (
            <button key={c.key} className={'cat-btn' + (cat === c.key ? ' active' : '')} onClick={() => setCat(c.key)}>
              <span className="ic"><c.Icon s={32} /></span>
              {c.label}
            </button>
          ))}
        </div>
        <div className="search" role="search">
          <span className="mag" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.5" y2="16.5" />
            </svg>
          </span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search stories…"
            aria-label="Search stories by keyword"
            spellCheck={false}
          />
          {q && (
            <button type="button" className="clear" aria-label="Clear search" onClick={() => setQ('')}>
              ×
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Author photo for the byline: matched on the byline name, blank for anyone else. */
function authorAvatar(name?: string | null): string {
  const n = (name || '').toLowerCase();
  if (n.includes('keith')) return keithPhoto;
  if (n.includes('justin')) return justinPhoto;
  return '';
}

function Spotlight({ p }: { p: Card }) {
  return (
    <Link to={`/blog/${p.slug}`} className="spotlight">
      <div className="shot" style={{ backgroundImage: `url(${p.img})` }}>
        <span className="cat-pill">{p.catLabel}</span>
      </div>
      <div className="text">
        <div className="kicker">CBL Featured{p.city ? ` · ${p.city}` : ''}</div>
        <h3>{plainTitle(p.title)}</h3>
        <p>{p.excerpt}</p>
        <div className="byline">
          {p.avatar && <div className="avatar" style={{ backgroundImage: `url(${p.avatar})` }} />}
          <div>
            <div className="author">{p.author}</div>
            <div className="meta">{p.date}{p.city ? ` · ${p.city}` : ''}</div>
          </div>
        </div>
        <div className="actions">
          <span className="cta">Read the Story →</span>
          {p.likes > 0 && <span className="likes">♥ {p.likes}</span>}
        </div>
      </div>
    </Link>
  );
}

function PostCard({ p }: { p: Card }) {
  return (
    <Link to={`/blog/${p.slug}`} className="post" style={{ textDecoration: 'none' }}>
      <div className="img" style={{ backgroundImage: `url(${p.img})` }}>
        <span className="cat-pill">{p.catLabel}</span>
        {p.city && <span className="read-time">{p.city}</span>}
      </div>
      <div className="body">
        <h3>{plainTitle(p.title)}</h3>
        <p className="excerpt">{p.excerpt}</p>
        <div className="byline">
          {p.avatar && <div className="avatar" style={{ backgroundImage: `url(${p.avatar})` }} />}
          <div className="meta">
            <span className="author">{p.author}</span>
            <span className="date">{p.date}</span>
          </div>
          {p.likes > 0 && <span className="lk">♥ {p.likes}</span>}
          <span className="arrow">›</span>
        </div>
      </div>
    </Link>
  );
}

function Newsletter() {
  const [email, setEmail] = useState('');
  const [hp, setHp] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [msg, setMsg] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (hp) return; // honeypot — drop bots silently
    setState('sending');
    setMsg('');
    const { error, already } = await subscribeEmail(email);
    if (error) {
      setState('idle');
      setMsg(error);
      return;
    }
    setState('done');
    setMsg(already ? "You're already on the list — thanks!" : "You're in. Watch your inbox for the next dispatch.");
    setEmail('');
  }

  return (
    <section className="band tight news-band">
      <div className="band-inner">
        <div className="news-grid">
          <div>
            <div className="section-eyebrow">monthly · the cbl dispatch</div>
            <h2 className="section-h2">
              One email a month<br /><span className="it">that's worth opening</span>
            </h2>
            <p style={{ color: '#B0B0B0', fontSize: 15, lineHeight: 1.55, maxWidth: '52ch', marginBottom: 20 }}>
              Top picks for the month, member-only deals, and the occasional dispatch from Buckee. No spam,
              no algorithm tricks. Written by real people who actually know your city, wherever that is.
            </p>
          </div>
          <div>
            {state === 'done' ? (
              <div className="news-done">✓ {msg}</div>
            ) : (
              <form className="news-form" onSubmit={submit}>
                <input
                  type="email"
                  placeholder="you@yourcity.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  aria-label="Your email"
                />
                <input className="hp" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} />
                <button type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Joining…' : 'Subscribe →'}</button>
              </form>
            )}
            {msg && state !== 'done' && <div className="news-msg">{msg}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}

// A boast about a restaurant or a driver is a referral waiting to happen —
// nudge it at submit time (restaurant → 20% commission; driver → your private
// driver via QR), and route them to the action on success.
const REF_NUDGE: Record<string, string> = {
  eats: 'Love this spot? Put them on CBL and earn 20% when they join under your code.',
  transportation:
    "Got a driver you'd ride with anytime? They can join the CBL Private Membership and become your own scheduled driver — booked directly, on your terms.",
};
const REF_CHECK: Record<string, string> = {
  eats: "I'd like to get this spot on CBL (and earn my referral).",
  transportation: "I'd like to set my driver up on CBL's Private Membership.",
};

/**
 * "The Regulars" — rider and driver testimonials, run unedited.
 *
 * ⚠️ BRAD'S WORDS ARE APPROVED VERBATIM. Do not rewrite, tighten, correct the
 * grammar, or "improve" them. The attribution is FIRST NAME ONLY: he approved
 * that exact wording and did not give a surname, so one must never be added or
 * inferred from anywhere.
 *
 * The two open slots are intentional and must never read as real testimonials —
 * dashed, greyed, and explicitly labelled as awaiting one.
 *
 * Photo: Keith's own shot of his car outside Coughlin's Law. The spec said to
 * leave the slot empty rather than use the restaurant's own photography, which
 * we have no written permission for. This is our photo, so it clears that bar
 * rather than sidestepping it.
 *
 * No FTC disclosure here: this is not affiliate content.
 */
function TheRegulars() {
  // A shared story link (/blog?story=the-regulars) lands on the blog index, so
  // bring the reader to the section rather than making them hunt for it. The
  // fragment alone would not do this reliably — the section renders after the
  // posts grid has loaded, so the browser's own anchor jump fires too early.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const story = new URLSearchParams(window.location.search).get('story');
    if (story !== 'the-regulars') return;
    const el = document.getElementById('the-regulars');
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }, []);
  return (
    <section className="band regulars" id="the-regulars">
      <div className="band-inner">
        <div className="head-row">
          <div>
            <div className="section-eyebrow">riders &amp; independent drivers · unedited</div>
            <h2 className="section-h2">
              The Regulars <span className="it">in their own words</span>
            </h2>
            <p className="sub">
              Riders and independent drivers on what changes when the person behind the wheel is a
              person you know. No scripts, no incentives, no five stars out of five. We ask, they
              answer, we run it the way they wrote it.
            </p>
          </div>
          <div className="count">1 Story</div>
        </div>

        <article className="featured-story">
          <div className="shot">
            <span className="tag">Story of the month</span>
            <span className="city-chip">Pittsburgh</span>
            <img
              className="photo"
              src="/blog/regulars/brad-coughlins.jpg"
              alt="An independent driver&rsquo;s car parked outside Coughlin&rsquo;s Law Kitchen &amp; Brew Pub in Pittsburgh"
              loading="lazy"
            />
            <div className="whodat">
              <div className="name">Brad</div>
              <div className="role">Manager at Coughlin's Law<br />Kitchen &amp; Brewpub</div>
              <div className="meta"><span>Rider</span><span>Since 2026</span></div>
            </div>
          </div>

          <div className="quote">
            <div className="mark" aria-hidden="true">&ldquo;</div>
            <p className="pull">It&rsquo;s the difference between ordering a ride and having a guy.</p>
            <div className="body-quote">
              <p>
                I had no idea anything like this existed until a driver handed me his QR code and
                walked me through joining. Took me less than 5 minutes to sign up through the app.
                Now I&rsquo;ve got the same driver scheduled for my shifts. He knows my hours, and
                having a set time for pickup without having to pay the extra fee is much easier than
                rolling the dice on estimated wait times through the larger apps when I have to get
                to work.
              </p>
              <p>I still use the big apps when I&rsquo;m traveling. But for my daily runs, this is it.</p>
            </div>
            <div className="attrib">
              <div className="who">
                <b>Brad</b>, Manager at Coughlin&rsquo;s Law Kitchen &amp; Brewpub · Pittsburgh, PA
              </div>
              <div className="verified">Verified rider</div>
            </div>

            {/* The spot he runs, inside the card rather than as a second one below
                it — it is part of who Brad is, and it fills the space the quote
                leaves. Rating and review count are REAL (Google Places, the Nebo
                Pointe location specifically, not the Mt. Washington sister pub).
                The "More info" link is the one unavoidable external jump: there is
                no Coughlin's listing in our Directory to send the click to yet, so
                it opens their Maps entry in a new tab. Replace it with the internal
                link the day that listing exists. */}
            <div className="spot">
              <div className="spot-head">
                <span className="spot-label">The spot he runs</span>
                <span className="spot-rating">
                  <b>4.1</b> · 406 reviews
                </span>
              </div>
              <div className="biz">
                <b>Coughlin&rsquo;s Law Kitchen &amp; Brew Pub at Nebo Pointe</b> · 138 Green Valley Rd,
                Pittsburgh. Fourteen house brews, a wood fired oven, and the{' '}
                <span className="dish">Crab Rangoon Nachos</span> we are still thinking about.
              </div>
              <a
                className="spot-more"
                href="https://www.google.com/maps/place/?q=place_id:ChIJUfLbH3KLNIgRHSOwWKqheDc"
                target="_blank"
                rel="noopener noreferrer"
              >
                More info →
              </a>
            </div>

            {/* Sits where the reader finishes reading, inside the card, so it
                belongs to the STORY rather than to Brad's identity block. Was
                under the whole card first, which read as attached to the photo
                column (Keith, 2026-08-24).

                Explicitly the ?story= URL, never window.location.href: the default
                would share /blog, which previews as the generic blog card, and
                carrying Brad's photo and quote is the entire point of the link. */}
        <ShareBar
          title="&ldquo;It&rsquo;s the difference between ordering a ride and having a guy.&rdquo; — Brad, Coughlin&rsquo;s Law"
          url={`${typeof window !== 'undefined' ? window.location.origin : 'https://citybucketlist.com'}/blog?story=the-regulars`}
        />
          </div>
        </article>

        <div className="slots">
          <div className="slot">
            <div className="kicker">Open slot · Independent driver story</div>
            <h4>Your driver&rsquo;s<br />side of it</h4>
            <div className="ghost" aria-hidden="true"><i /><i /><i /></div>
            <div className="foot">Awaiting first independent driver testimonial</div>
          </div>
          <div className="slot">
            <div className="kicker">Open slot · Rider story</div>
            <h4>The next<br />regular</h4>
            <div className="ghost" aria-hidden="true"><i /><i /><i /></div>
            <div className="foot">Awaiting next rider testimonial</div>
          </div>
        </div>

        <div className="regulars-cta">
          <div>
            <div className="t">Got a driver worth bragging about?<span>tell us.</span></div>
            <div className="s">
              Two questions, five minutes, your name on it. The good ones run here and in the monthly
              Dispatch, and if it is your business we will send people your way.
            </div>
          </div>
          <a className="btn" href="#share-your-story">Share your story →</a>
        </div>
      </div>
    </section>
  );
}

function ShareStory() {
  const { profile } = useAuth();
  const refCode = profile?.referral_code || '';
  const [f, setF] = useState<StorySubmission>({ name: '', email: '', city: '', category: '', title: '', body: '', wants_referral: false });
  const [hp, setHp] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [msg, setMsg] = useState('');
  const set = <K extends keyof StorySubmission>(k: K, v: StorySubmission[K]) => setF((s) => ({ ...s, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (hp) return; // honeypot
    setState('sending');
    setMsg('');
    const { error } = await submitStory(f);
    if (error) {
      setState('idle');
      setMsg(error);
      return;
    }
    setState('done');
  }

  const referable = f.category === 'eats' || f.category === 'transportation';

  return (
    <section className="band share-band" id="share-your-story">
      <div className="band-inner">
        <div className="share-grid">
          <div className="share-copy">
            <div className="section-eyebrow">your city · your call</div>
            <h2 className="section-h2">
              Boast about <span className="it">your city</span>
            </h2>
            <p>
              The best restaurant nobody's writing about. A driver worth knowing. The hidden gem only
              locals find. Got a story? We'll help you tell it, with your name on it. And if it's a spot or a
              driver, you can turn it into rewards.
            </p>
          </div>
          {state === 'done' ? (
            <div className="share-done">
              <div className="sd-check">✓</div>
              <h3>Got it — thank you!</h3>
              <p>Our team reads every one. If we run your story, we'll reach out.</p>
              {f.category === 'eats' && (
                <a className="sd-cta" href={`/partner-restaurants${refCode ? `?ref=${refCode}` : ''}`}>
                  Put them on CBL &amp; earn 20% →
                </a>
              )}
              {f.category === 'transportation' && (
                <a className="sd-cta" href="/transportation">
                  Set up your own driver →
                </a>
              )}
            </div>
          ) : (
            <form className="share-form" onSubmit={submit}>
              <div className="sf-row">
                <input placeholder="Your name" value={f.name} onChange={(e) => set('name', e.target.value)} aria-label="Your name" />
                <input placeholder="Your city" value={f.city} onChange={(e) => set('city', e.target.value)} aria-label="Your city" />
              </div>
              <div className="sf-row">
                <select value={f.category} onChange={(e) => set('category', e.target.value)} aria-label="What's it about?">
                  <option value="">What's it about?</option>
                  <option value="eats">Eats &amp; Drinks</option>
                  <option value="transportation">Transportation</option>
                  <option value="attractions">Attractions</option>
                  <option value="travels">Travels</option>
                  <option value="other">Something else</option>
                </select>
                <input type="email" placeholder="Email (so we can reach you)" value={f.email} onChange={(e) => set('email', e.target.value)} aria-label="Your email" />
              </div>
              {referable && <div className="ref-nudge">{REF_NUDGE[f.category]}</div>}
              <input placeholder="Give it a headline" value={f.title} onChange={(e) => set('title', e.target.value)} aria-label="Headline" />
              <textarea rows={4} placeholder="Tell us the story — what makes it worth the list?" value={f.body} onChange={(e) => set('body', e.target.value)} aria-label="Your story" />
              {referable && (
                <label className="ref-check">
                  <input type="checkbox" checked={f.wants_referral} onChange={(e) => set('wants_referral', e.target.checked)} />
                  {REF_CHECK[f.category]}
                </label>
              )}
              <input className="hp" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} />
              {msg && <div className="share-msg">{msg}</div>}
              <button type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Share your story →'}</button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

export function Blog() {
  const [raw, setRaw] = useState<BlogCard[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [cat, setCat] = useState('ALL');
  const [q, setQ] = useState('');
  const [searchParams] = useSearchParams();

  useEffect(() => {
    let live = true;
    getPublishedPosts().then((p) => live && setRaw(p));
    getLikeCounts().then((c) => live && setCounts(c));
    return () => {
      live = false;
    };
  }, []);

  // Deep-link from the CBL Blog nav dropdown: /blog?category=transportation
  // pre-selects that category filter.
  useEffect(() => {
    const c = (searchParams.get('category') || '').toLowerCase();
    if (c && CATEGORY_PARAM[c]) setCat(CATEGORY_PARAM[c]);
  }, [searchParams]);

  const posts = (raw ?? []).map((p) => toCard(p, counts[p.slug] ?? 0));

  const cats = CATS;
  const query = q.trim().toLowerCase();
  const matchesQuery = (p: Card) =>
    !query || [p.title, p.excerpt, p.author, p.city, p.catLabel].some((f) => f.toLowerCase().includes(query));
  const filtered = posts.filter((p) => (cat === 'ALL' || p.cats.includes(cat)) && matchesQuery(p));
  const searching = query.length > 0;
  const catLabel = cats.find((c) => c.key === cat)?.label;
  const featured = searching ? undefined : filtered.find((p) => p.featured);
  const rest = filtered.filter((p) => p.slug !== featured?.slug);

  return (
    <main className="cbl-blog">
      <style>{BLOG_CSS}</style>

      <Hero />
      {cats.length > 1 && <Filters cats={cats} cat={cat} setCat={setCat} q={q} setQ={setQ} />}

      <section className="band">
        <div className="band-inner">
          <div className="section-head">
            <div>
              <div className="section-eyebrow">{searching ? `results · “${q.trim()}”` : 'latest · refreshed weekly'}</div>
              <h2 className="section-h2">
                {searching ? 'Search results' : cat === 'ALL' ? 'Latest stories' : catLabel}
                <span className="it">
                  {searching ? (cat === 'ALL' ? 'across the CBL network' : `in ${catLabel}`) : 'from the CBL network'}
                </span>
              </h2>
            </div>
            <div className="count"><b>{filtered.length}</b> {filtered.length === 1 ? 'story' : 'stories'}</div>
          </div>

          {raw === null ? (
            <div className="state">Loading stories…</div>
          ) : posts.length === 0 ? (
            <div className="state">Our first field notes are being finalized. Check back soon.</div>
          ) : filtered.length === 0 ? (
            searching ? (
              <div className="state">No stories match “{q.trim()}”{cat === 'ALL' ? '' : ` in ${catLabel}`} — try another word or clear the search.</div>
            ) : (
              <div className="state">New {catLabel} stories are on the way — check back soon.</div>
            )
          ) : (
            <>
              {featured && <Spotlight p={featured} />}
              <div className="posts-grid">
                {rest.map((p) => (
                  <PostCard key={p.slug} p={p} />
                ))}
              </div>
              <AdSlot key="list" slot={AD_SLOTS.inPost} />
            </>
          )}
        </div>
      </section>

      {/* stories, then what people say about the service, then tell us yours */}
      <TheRegulars />
      <ShareStory />
      <Newsletter />
    </main>
  );
}
