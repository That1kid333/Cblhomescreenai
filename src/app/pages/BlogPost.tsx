import { Fragment, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getPostBySlug, getPublishedPosts, plainTitle, titleParts, type BlogPost as Post, type BlogCard } from '../lib/blog';
import { Markdown } from '../components/Markdown';
import { LikeButton } from '../components/LikeButton';
import { ShareBar } from '../components/ShareBar';
import { ReadingProgress } from '../components/ReadingProgress';
import { EmailCapture } from '../components/EmailCapture';
import { AdSlot, AD_SLOTS } from '../components/AdSlot';

/** Rough read time from the markdown body (~200 wpm, floor of 1 min). */
function readMinutes(md?: string | null): number {
  if (!md) return 0;
  const words = md.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/**
 * Split the markdown body into two halves at a paragraph boundary near the 50%
 * mark, so an inline email band can sit mid-article. Splitting on blank lines
 * keeps lists/blockquotes (single blocks) intact. Returns ['', full] worth of
 * no-split when the article is too short to bother.
 */
function splitBody(md?: string | null): [string, string] {
  if (!md) return ['', ''];
  const paras = md.split(/\n\n+/);
  if (paras.length < 6) return [md, '']; // too short — no mid-article band
  const total = md.length;
  let acc = 0;
  let idx = paras.length;
  for (let i = 0; i < paras.length; i++) {
    acc += paras[i].length + 2;
    if (acc >= total * 0.5) { idx = i + 1; break; }
  }
  idx = Math.max(2, Math.min(paras.length - 2, idx)); // keep real content on both sides
  return [paras.slice(0, idx).join('\n\n'), paras.slice(idx).join('\n\n')];
}

/** Pick up to 3 related posts: prefer same vertical, then same city, then recent. */
function pickRelated(all: BlogCard[], current: Post): BlogCard[] {
  const others = all.filter((p) => p.slug !== current.slug);
  const score = (p: BlogCard) =>
    (p.vertical && current.vertical && p.vertical === current.vertical ? 2 : 0) +
    (p.city && current.city && p.city === current.city ? 1 : 0);
  return [...others].sort((a, b) => score(b) - score(a)).slice(0, 3);
}

/**
 * CBL Blog — post detail (/blog/:slug). Renders the "Where the Locals Go"
 * template: kicker, title, dek, byline, hero, markdown body (which already
 * carries the driver's-take pull-quote), then the first-party media gallery.
 */

const GOLD = '#C99742';
const DISPLAY = "'myriad-pro', 'Source Sans 3', sans-serif";
const ITALIC = "'Playfair Display', serif";
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const CSS = `
.cbl-post { background:#0A0A0A; color:#EDEDED; font-family:${DISPLAY}; -webkit-font-smoothing:antialiased; min-height:100vh; }
.cbl-post *,.cbl-post *::before,.cbl-post *::after { box-sizing:border-box; }
.cbl-post a { color:${GOLD}; }
.cbl-post .col { padding:0 22px; }
.cbl-post .col-inner { max-width:1080px; margin:0 auto; position:relative; }
/* Ads (blog pages only). Every ad is a fixed box with its space held open
   before the ad arrives, so nothing pops in, grows or pushes the story around.
   In-post slots sit in the 720px reading column. The sidebar slot sits still at
   the top of the empty right gutter on wide screens (it does not follow the
   reader) and is hidden below 1100px. */
.cbl-post .cbl-ad { max-width:720px; margin:34px 0; }
.cbl-post .cbl-ad-box { position:relative; width:100%; overflow:hidden; --ad-h:280px; }
.cbl-post .cbl-ad-box::before { content:''; display:block; height:var(--ad-h); }
@media (max-width:600px){ .cbl-post .cbl-ad-box { --ad-h:250px; } }
.cbl-post .cbl-ad-label { font-family:${MONO}; font-size:10px; letter-spacing:.14em; text-transform:uppercase; color:#6a6a6a; margin-bottom:6px; }
.cbl-post .ad-rail { display:none; }
@media (min-width:1100px){
  .cbl-post .ad-rail { display:block; position:absolute; top:0; right:0; bottom:0; width:300px; }
  .cbl-post .ad-rail .cbl-ad { margin:24px 0 0; }
  .cbl-post .ad-rail .cbl-ad-box { width:300px; --ad-h:600px; }
}
/* The sidebar rail only spans .post-main (the story itself), so the side ad
   can never land on top of the "Keep exploring" cards. */
.cbl-post .post-main { position:relative; }
.cbl-post .post-main > .body, .cbl-post .post-main > .gallery, .cbl-post .post-main > .likebar, .cbl-post .col-inner > .foot { max-width:720px; }

.cbl-post .back { display:inline-block; margin:26px 0 4px; font-family:${MONO}; font-size:11px; letter-spacing:.1em; text-transform:uppercase; color:#8a8a8a; }
.cbl-post .back:hover { color:${GOLD}; }

.cbl-post .kick { font-family:${MONO}; font-size:11px; letter-spacing:.16em; text-transform:uppercase; color:${GOLD}; margin:22px 0 12px; }
.cbl-post h1.title { font-family:${DISPLAY}; font-weight:900; font-size:clamp(32px,5.2vw,52px); line-height:1.02; letter-spacing:-.015em; color:#fff; margin:0 0 14px; text-wrap:balance; }
/* Author marks the accent with *asterisks*. Matches the .it treatment on the
   Travels / Attractions / Partner heroes — the blog was the one page without it. */
.cbl-post h1.title .it { font-family:${ITALIC}; font-style:italic; font-weight:600; color:${GOLD}; font-size:.95em; letter-spacing:0; }
.cbl-post .dek { font-family:${ITALIC}; font-style:italic; font-size:clamp(17px,2.4vw,21px); line-height:1.45; color:#C7C7C7; margin:0 0 18px; text-wrap:pretty; }
/* Partner lockup. Reusable for any partnership announcement: put the logos in
   media[] with slot:'partner' and they render here, in the brand's own artwork.
   NO invert filter — Ticketmaster and Expedia both supply correct white/colour
   assets and filtering a brand's own logo is what their brand teams object to. */
.cbl-post .partners { margin:0 0 22px; }
.cbl-post .partners .plabel { font-family:${MONO}; font-size:10px; letter-spacing:.18em; text-transform:uppercase; color:#7a7a7a; margin-bottom:11px; }
.cbl-post .partners .plogos { display:flex; align-items:center; gap:22px; flex-wrap:wrap; }
.cbl-post .partners .plogos img { height:26px; width:auto; display:block; }
.cbl-post .partners .psep { width:1px; height:26px; background:rgba(255,255,255,.18); }
@media (max-width:640px){ .cbl-post .partners .plogos img { height:22px; } .cbl-post .partners .psep { display:none; } }
.cbl-post .by { font-family:${MONO}; font-size:11px; letter-spacing:.06em; text-transform:uppercase; color:#8a8a8a; margin-bottom:24px; }
.cbl-post .by b { color:${GOLD}; font-weight:700; }

/* header: title/dek/byline beside the hero image; body flows below */
.cbl-post .head { padding:0 22px; }
.cbl-post .head-inner { max-width:1080px; margin:0 auto; display:grid; grid-template-columns:1.05fr .95fr; gap:42px; align-items:center; padding:6px 0 30px; }
.cbl-post .head-text { min-width:0; }
.cbl-post .head-media img { width:100%; border-radius:16px 0 16px 0; display:block; box-shadow:0 16px 44px rgba(0,0,0,.55); }
/* no hero photo: collapse to a single left-aligned column (title + body align left) */
.cbl-post .head-inner.no-media { grid-template-columns:1fr; }
.cbl-post .head-inner.no-media .head-text { max-width:760px; }
@media (max-width:860px){
  .cbl-post .head-inner { grid-template-columns:1fr; gap:20px; padding-bottom:20px; }
  .cbl-post .head-media { margin-top:4px; }
}

/* article body */
.cbl-post .body { font-size:18px; line-height:1.72; color:#DcDcDc; }
.cbl-post .body p { margin:0 0 20px; text-wrap:pretty; }
.cbl-post .body h2 { font-family:${DISPLAY}; font-weight:900; font-size:26px; line-height:1.15; letter-spacing:-.01em; color:#fff; margin:36px 0 14px; text-wrap:balance; }
.cbl-post .body h3 { font-family:${DISPLAY}; font-weight:800; font-size:20px; color:#fff; margin:28px 0 10px; text-wrap:balance; }
.cbl-post .body ul { margin:0 0 20px; padding-left:0; list-style:none; }
.cbl-post .body li { position:relative; padding-left:22px; margin-bottom:11px; text-wrap:pretty; }
.cbl-post .body li::before { content:''; position:absolute; left:0; top:11px; width:8px; height:8px; border-radius:50%; background:${GOLD}; }
.cbl-post .body ol { margin:4px 0 22px; padding-left:0; list-style:none; counter-reset:bl; }
.cbl-post .body ol li { padding-left:42px; margin-bottom:14px; }
.cbl-post .body ol li::before { counter-increment:bl; content:counter(bl,decimal-leading-zero); width:auto; height:auto; background:none; border-radius:0; top:1px; font-family:${MONO}; font-size:15px; font-weight:700; color:${GOLD}; }
.cbl-post .body strong { color:#fff; font-weight:700; }
.cbl-post .body blockquote { margin:30px 0; padding:20px 26px; border-left:3px solid ${GOLD}; background:rgba(201,151,66,.07); border-radius:0 10px 10px 0; }
.cbl-post .body blockquote p { margin:0 0 6px; font-family:${ITALIC}; font-style:italic; font-size:20px; line-height:1.5; color:#F0E6D2; text-wrap:pretty; }
.cbl-post .body blockquote p:last-child { margin:0; }

/* Inline images in the body (markdown ![caption](url)) */
.cbl-post .body figure.mdfig { margin:26px 0 30px; }
.cbl-post .body figure.mdfig img { width:100%; border-radius:14px 0 14px 0; display:block; border:1px solid rgba(255,255,255,.08); box-shadow:0 12px 34px rgba(0,0,0,.5); }
.cbl-post .body figure.mdfig figcaption { margin-top:9px; font-family:${MONO}; font-size:10.5px; letter-spacing:.04em; color:#888; text-wrap:pretty; }
.cbl-post .body figure.mdfig figcaption b, .cbl-post .body figure.mdfig figcaption strong { color:${GOLD}; }
/* Portrait card image — constrained so a tall card isn't full-bleed */
.cbl-post .body figure.mdfig.card { max-width:320px; }
.cbl-post .body figure.mdfig.card img { border-color:rgba(201,151,66,.3); box-shadow:0 14px 40px rgba(0,0,0,.6); }
.cbl-post .body figure.mdfig.logo { max-width:none; margin:22px 0 8px; }
.cbl-post .body figure.mdfig.logo img { width:auto; height:34px; max-width:100%; border:0; box-shadow:none; border-radius:0; filter:brightness(0) invert(1); opacity:.92; }

/* Driver's Take — a dedicated optional callout (renders only when the field is filled) */
.cbl-post .dtake { max-width:720px; margin:38px 0 6px; padding:22px 26px; border-left:3px solid ${GOLD}; background:rgba(201,151,66,.08); border-radius:0 14px 14px 0; }
.cbl-post .dtake .dtake-label { font-family:${MONO}; font-size:10.5px; letter-spacing:.18em; text-transform:uppercase; color:${GOLD}; margin-bottom:10px; }
.cbl-post .dtake blockquote { margin:0; font-family:${ITALIC}; font-style:italic; font-size:21px; line-height:1.5; color:#F0E6D2; }
.cbl-post .dtake .dtake-by { margin-top:10px; font-family:${DISPLAY}; font-weight:800; font-size:13px; letter-spacing:.04em; text-transform:uppercase; color:#fff; }

/* media gallery */
.cbl-post .gallery { margin:40px 0 20px; display:flex; flex-direction:column; gap:22px; }
.cbl-post .gallery .m img, .cbl-post .gallery .m video { width:100%; border-radius:14px 0 14px 0; display:block; background:#000; }
.cbl-post .gallery .cap { margin-top:8px; font-family:${MONO}; font-size:10.5px; letter-spacing:.04em; color:#888; }
.cbl-post .gallery .cap b { color:${GOLD}; }

.cbl-post .likebar { margin-top:38px; display:flex; justify-content:center; }

/* author bio */
.cbl-post .author { max-width:720px; margin:40px 0 6px; padding:24px 26px; display:flex; gap:18px; align-items:center;
  background:linear-gradient(135deg, rgba(201,151,66,.08), rgba(255,255,255,.02)); border:1px solid rgba(201,151,66,.22); border-radius:18px 0 18px 0; }
.cbl-post .author-av { flex-shrink:0; width:60px; height:60px; border-radius:50%; overflow:hidden; display:flex; align-items:center; justify-content:center;
  background:#141414; border:2px solid ${GOLD}; box-shadow:0 0 0 3px rgba(201,151,66,.15); }
.cbl-post .author-av img { width:100%; height:100%; object-fit:cover; }
.cbl-post .author-av span { font-family:${DISPLAY}; font-weight:900; font-size:22px; color:${GOLD}; letter-spacing:.02em; }
.cbl-post .author-txt { min-width:0; }
.cbl-post .author-eyebrow { font-family:${MONO}; font-size:10px; letter-spacing:.18em; text-transform:uppercase; color:${GOLD}; font-weight:700; margin-bottom:4px; }
.cbl-post .author-name { font-family:${DISPLAY}; font-weight:900; font-size:19px; color:#fff; margin-bottom:6px; }
.cbl-post .author-bio { font-size:14.5px; line-height:1.55; color:#B8B8B8; margin:0; }

/* related posts — 3 image-led cards */
.cbl-post .related { max-width:1080px; margin:46px 0 8px; }
.cbl-post .related-head { font-family:${MONO}; font-size:11px; letter-spacing:.16em; text-transform:uppercase; color:${GOLD}; margin-bottom:16px; }
.cbl-post .related-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:20px; }
.cbl-post .rel-card { display:block; text-decoration:none; color:inherit; border-radius:14px 0 14px 0; overflow:hidden; background:#111; border:1px solid rgba(255,255,255,.08); transition:border-color .18s, transform .18s; }
.cbl-post .rel-card:hover { border-color:${GOLD}; transform:translateY(-3px); }
.cbl-post .rel-img { aspect-ratio:16/10; background:#0c0c0c; }
.cbl-post .rel-img img { width:100%; height:100%; object-fit:cover; display:block; }
.cbl-post .rel-ph { width:100%; height:100%; background:linear-gradient(135deg,#1a1a1a,#0c0c0c); }
.cbl-post .rel-body { padding:14px 16px 18px; }
.cbl-post .rel-kick { font-family:${MONO}; font-size:10px; letter-spacing:.12em; text-transform:uppercase; color:${GOLD}; margin-bottom:7px; }
.cbl-post .rel-title { font-family:${DISPLAY}; font-weight:800; font-size:17px; line-height:1.22; color:#fff; }
@media (max-width:860px){
  .cbl-post .related-grid { grid-template-columns:1fr; gap:14px; }
  .cbl-post .rel-card { display:grid; grid-template-columns:120px 1fr; }
  .cbl-post .rel-img { aspect-ratio:auto; }
  .cbl-post .author { margin-left:0; margin-right:0; }
}
.cbl-post .foot { border-top:1px solid rgba(255,255,255,.08); margin-top:34px; padding:26px 0 70px; }
.cbl-post .foot-share { margin-bottom:22px; }
.cbl-post .foot-share-label { font-family:${DISPLAY}; font-weight:800; font-size:15px; color:#fff; margin-bottom:12px; }
.cbl-post .foot a.more { font-family:${MONO}; font-size:11px; letter-spacing:.1em; text-transform:uppercase; }
.cbl-post .state { text-align:center; padding:120px 24px; color:#888; }
`;

export function BlogPost() {
  const { slug } = useParams();
  const [post, setPost] = useState<Post | null | undefined>(undefined); // undefined=loading, null=not found
  const [related, setRelated] = useState<BlogCard[]>([]);

  useEffect(() => {
    let live = true;
    if (!slug) return;
    setRelated([]);
    getPostBySlug(slug).then((p) => {
      if (!live) return;
      setPost(p);
      if (p) getPublishedPosts().then((all) => { if (live) setRelated(pickRelated(all, p)); });
    });
    return () => {
      live = false;
    };
  }, [slug]);

  useEffect(() => {
    if (post) document.title = `${post.seo_title || plainTitle(post.title)} — CBL Blog`;
  }, [post]);

  if (post === undefined) return <main className="cbl-post"><style>{CSS}</style><div className="state">Loading…</div></main>;
  if (post === null)
    return (
      <main className="cbl-post">
        <style>{CSS}</style>
        <div className="col">
          <div className="state">
            <p>That story isn’t here.</p>
            <Link to="/blog" className="back">← Back to the blog</Link>
          </div>
        </div>
      </main>
    );

  const hero = post.hero_image;
  const heroAlt = post.media.find((m) => m.slot === 'hero')?.alt || plainTitle(post.title);
  // slot:'partner' entries are header furniture, not gallery photos.
  const partners = post.media.filter((m) => m.slot === 'partner' && m.url);
  const gallery = post.media.filter((m) => m.url !== hero && m.slot !== 'partner');
  const mins = readMinutes(post.body_md);
  const bodyParts = splitBody(post.body_md);
  // author_photo / author_bio aren't in the schema yet — use them if Justin adds them,
  // otherwise fall back to a gold-ring initial avatar + a standard network blurb.
  const authorPhoto = (post as unknown as { author_photo?: string }).author_photo;
  const authorBio = (post as unknown as { author_bio?: string }).author_bio;
  const initials = (post.author_name || 'CBL')
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <main className="cbl-post">
      <style>{CSS}</style>
      <ReadingProgress />
      <div className="head">
        <div className={`head-inner${hero ? '' : ' no-media'}`}>
          <div className="head-text">
            <Link to="/blog" className="back">← The CBL Blog</Link>
            {post.kicker && <div className="kick">{post.kicker}</div>}
            <h1 className="title">
              {titleParts(post.title).map((part, i) =>
                part.accent ? <span className="it" key={i}>{part.text}</span> : <span key={i}>{part.text}</span>,
              )}
            </h1>
            {post.subtitle && <p className="dek">{post.subtitle}</p>}
            {partners.length > 0 && (
              <div className="partners">
                <div className="plabel">Official affiliate partners</div>
                <div className="plogos">
                  {partners.map((m, i) => (
                    <Fragment key={m.url}>
                      {i > 0 && <span className="psep" aria-hidden="true" />}
                      <img src={m.url} alt={m.alt || ''} />
                    </Fragment>
                  ))}
                </div>
              </div>
            )}
            {(post.author_name || mins > 0) && (
              <div className="by">
                {post.author_name && <>By <b>{post.author_name}</b></>}
                {post.author_name && post.city ? ` · ${post.city}` : (!post.author_name && post.city ? post.city : '')}
                {mins > 0 && <>{post.author_name || post.city ? ' · ' : ''}{mins} min read</>}
              </div>
            )}
            <ShareBar title={plainTitle(post.title)} />
          </div>
          {hero && (
            <div className="head-media">
              <img src={hero} alt={heroAlt} />
            </div>
          )}
        </div>
      </div>

      <div className="col">
        <div className="col-inner">
        <div className="post-main">
        <aside className="ad-rail" aria-label="Advertisement">
          <AdSlot key={`rail-${post.slug}`} slot={AD_SLOTS.sidebar} />
        </aside>
        <div className="body">{bodyParts[0] && <Markdown source={bodyParts[0]} />}</div>

        <AdSlot key={`in1-${post.slug}`} slot={AD_SLOTS.inPost} />

        {bodyParts[1] && (
          <>
            <EmailCapture source="blog-post" />
            <div className="body"><Markdown source={bodyParts[1]} /></div>
          </>
        )}

        {post.drivers_take && (
          <div className="dtake">
            <div className="dtake-label">Driver's Take</div>
            <blockquote>{post.drivers_take}</blockquote>
            {post.drivers_take_name && <div className="dtake-by">— {post.drivers_take_name}</div>}
          </div>
        )}
        {post.riders_take && (
          <div className="dtake">
            <div className="dtake-label">Rider's Take</div>
            <blockquote>{post.riders_take}</blockquote>
            {post.riders_take_name && <div className="dtake-by">— {post.riders_take_name}</div>}
          </div>
        )}

        {bodyParts[1] && <AdSlot key={`in2-${post.slug}`} slot={AD_SLOTS.inPost} />}

        {gallery.length > 0 && (
          <div className="gallery">
            {gallery.map((m, i) =>
              m.type === 'video' ? (
                <div className="m" key={i}>
                  <video controls preload="none" poster={m.poster} playsInline>
                    <source src={m.url} type="video/mp4" />
                  </video>
                  {(m.alt || m.credit) && (
                    <div className="cap">
                      {m.alt}
                      {m.credit ? <> — <b>{m.credit}</b></> : null}
                    </div>
                  )}
                </div>
              ) : (
                <div className="m" key={i}>
                  <img src={m.url} alt={m.alt || ''} />
                  {m.alt && <div className="cap">{m.alt}</div>}
                </div>
              ),
            )}
          </div>
        )}

        <div className="likebar">
          <LikeButton slug={post.slug} />
        </div>

        {post.author_name && (
          <div className="author">
            <div className="author-av">
              {authorPhoto ? <img src={authorPhoto} alt={post.author_name} /> : <span>{initials}</span>}
            </div>
            <div className="author-txt">
              <div className="author-eyebrow">Written by</div>
              <div className="author-name">{post.author_name}</div>
              <p className="author-bio">
                {authorBio ||
                  (() => {
                    // Only claim "in {city}" for LOCAL posts; a travel/destination
                    // post (Travels) is about a place the author isn't necessarily from.
                    const first = post.author_name.split(' ')[0];
                    const local = !['travels', 'flights', 'stays'].includes((post.vertical || '').toLowerCase());
                    const where = local && post.city ? ` in ${post.city}` : '';
                    return `${first} is part of the City Bucket List network${where}, sharing the ${local ? 'local ' : ''}spots worth your bucket list.`;
                  })()}
              </p>
            </div>
          </div>
        )}

        </div>

        {related.length > 0 && (
          <div className="related">
            <div className="related-head">Keep exploring</div>
            <div className="related-grid">
              {related.map((r) => (
                <Link key={r.slug} to={`/blog/${r.slug}`} className="rel-card">
                  <div className="rel-img">
                    {r.hero_image ? <img src={r.hero_image} alt={plainTitle(r.title)} loading="lazy" /> : <div className="rel-ph" />}
                  </div>
                  <div className="rel-body">
                    {(r.vertical || r.city) && (
                      <div className="rel-kick">{[r.vertical, r.city].filter(Boolean).join(' · ')}</div>
                    )}
                    <div className="rel-title">{r.title}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="foot">
          <div className="foot-share">
            <div className="foot-share-label">Know someone who’d love this?</div>
            <ShareBar title={plainTitle(post.title)} />
          </div>
          <Link to="/blog" className="more">← More from the CBL Blog</Link>
        </div>
        </div>
      </div>
    </main>
  );
}
