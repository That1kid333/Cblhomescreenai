// Dynamic sitemap.xml — lists the static marketing pages, every published blog
// post, and every publicly visible directory listing (all pulled live from
// Supabase), so search engines and AI crawlers discover new stories and new ads
// automatically. Uses the request origin, so it works on both the preview host
// and citybucketlist.com. See netlify.toml for the path.

import type { Context } from 'https://edge.netlify.com';

const SUPABASE_URL = 'https://jgbaqzgkdqqvxmqytgsx.supabase.co';
const PUBLISHABLE = 'sb_publishable_ftx_EkI4-nj0vfUqbP0FzQ_XRGsXZJ9';

// Public marketing routes worth indexing (keep in sync as pages are added —
// the /page-ready skill reminds you to).
const STATIC_PATHS = [
  '/',
  '/blog',
  '/travels',
  '/transportation',
  '/eats-and-drinks',
  '/attractions',
  '/delivery',
  '/directory',
  '/concierge',
  '/affiliates',
  '/partner-restaurants',
  '/partner-attractions',
  '/our-story',
  '/how-it-works',
  '/meet-buckee',
  '/faq',
  '/contact',
  '/app',
  '/agent-connect',
  '/arcade',
  '/feedback',
  '/terms',
];
// Not listed on purpose: /login and /studio (member pages, marked noindex).


const sbHeaders = { apikey: PUBLISHABLE, Authorization: `Bearer ${PUBLISHABLE}` };

/** Read rows with the publishable (anon) key — RLS decides what is public.
 *  Any failure returns nothing so the sitemap still lists the static pages. */
async function sbRows<T>(query: string): Promise<T[]> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, { headers: sbHeaders });
    return r.ok ? ((await r.json()) as T[]) : [];
  } catch (_e) {
    return [];
  }
}

const xmlEsc = (s: string): string =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const isoDay = (d?: string | null): string => {
  if (!d) return '';
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? '' : t.toISOString().slice(0, 10);
};

export default async function handler(req: Request, _context: Context): Promise<Response> {
  const origin = new URL(req.url).origin;

  const [posts, listings] = await Promise.all([
    sbRows<{ slug: string; updated_at?: string | null }>(
      'blog_posts?select=slug,updated_at&status=eq.published',
    ),
    // Directory ads are shareable at /directory?listing=<id>. RLS already limits
    // this to active, non-expired listings (and driver posts to drivers with a
    // live membership), so whatever comes back is exactly what is public.
    sbRows<{ id: number | string; updated_at?: string | null }>(
      'directory_listings?select=id,updated_at&status=eq.active&order=updated_at.desc&limit=1000',
    ),
  ]);

  const entry = (loc: string, lastmod?: string | null) => {
    const day = isoDay(lastmod);
    return `  <url><loc>${xmlEsc(loc)}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}</url>`;
  };

  const urls = [
    ...STATIC_PATHS.map((p) => entry(`${origin}${p}`)),
    ...posts.map((p) => entry(`${origin}/blog/${p.slug}`, p.updated_at)),
    ...listings.map((l) => entry(`${origin}/directory?listing=${encodeURIComponent(String(l.id))}`, l.updated_at)),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;

  return new Response(xml, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
