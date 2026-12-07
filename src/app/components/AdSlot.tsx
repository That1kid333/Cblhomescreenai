import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/**
 * Google AdSense (publisher ca-pub-7535767218577910). BLOG PAGES ONLY.
 *
 * Ads belong on the blog list (/blog) and inside blog stories (/blog/:slug),
 * nowhere else. So the AdSense script is not in index.html: the first ad slot
 * on a blog page loads it, once. Every other page (home, directory, studio...)
 * never loads Google's ad code, so Auto ads can't drop an ad there either.
 *
 * This is a single-page app, so once the script is in, it stays for the life of
 * the tab. AdsRouteGuard (mounted in Layout) does one full page load when a
 * reader leaves the blog for another page, which clears the script and any ad
 * Google placed on its own.
 *
 * Slot ids come from AdSense > Ads > By ad unit.
 */
export const AD_CLIENT = 'ca-pub-7535767218577910';
export const AD_SLOTS = {
  inPost: '2200203529', // "CBL Blog in-post", responsive display (also used on the blog list)
  sidebar: '4407951500', // "CBL Blog sidebar", responsive display
} as const;

// Google's standard code. Note: Auto ads (extra ads Google places by itself,
// like the bottom anchor bar) follow the AdSense account setting, not this
// code; checked live Dec 7 they still appeared on /blog without ?client=. To
// keep only our own slots, turn Auto ads off for this site in AdSense.
const SCRIPT_SRC = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}`;

/** The only paths allowed to show ads: the blog list and blog stories. */
export function isAdRoute(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, '') || '/';
  return p === '/blog' || p.startsWith('/blog/');
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
    __cblAdsLoaded?: boolean;
  }
}

/** Add the AdSense script to the page once. Never on a non-blog path. */
function loadAdSense() {
  if (window.__cblAdsLoaded || !isAdRoute(window.location.pathname)) return;
  window.__cblAdsLoaded = true;
  const s = document.createElement('script');
  s.async = true;
  s.src = SCRIPT_SRC;
  s.crossOrigin = 'anonymous';
  document.head.appendChild(s);
}

/** Mounted once in Layout. If the AdSense script was loaded on a blog page and
 *  the reader moves to a page outside the blog, load that page fresh so no
 *  ad code or Google-placed ad follows them there. */
export function AdsRouteGuard() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (window.__cblAdsLoaded && !isAdRoute(pathname)) {
      window.location.reload();
    }
  }, [pathname]);
  return null;
}

type Props = { slot: string; className?: string; label?: boolean };
// Every slot is a fixed-size box set by the page's CSS (.cbl-ad-box --ad-h),
// so its space is held whether the ad is loading, filled or empty. The height
// comes from a ::before spacer and the ad sits absolutely inside it, because
// Google's script rewrites height styles on an ad's parents.
// We leave out data-ad-format="auto" and full-width-responsive on purpose: with
// those, Google resizes the ad after it loads, which made ads pop in, grow and
// shift the page while people scrolled.

export function AdSlot({ slot, className, label = true }: Props) {
  const ref = useRef<HTMLModElement>(null);

  useEffect(() => {
    const ins = ref.current;
    if (!isAdRoute(window.location.pathname)) return;
    // An <ins> can only be filled once; skip if Google already took this one.
    if (!ins || ins.getAttribute('data-adsbygoogle-status')) return;
    // A slot hidden by CSS (the sidebar on phones) has no width; asking Google
    // to fill it only wastes a request and logs an error.
    if (ins.offsetWidth === 0) return;
    loadAdSense();
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers or a slot with no width throw here. The page must not break.
    }
  }, []);

  // The wrapper reserves its own space (min-height + margins, set by the page's
  // CSS) so an ad sits between blocks of content and never on top of them.
  return (
    <div className={`cbl-ad ${className ?? ''}`}>
      {label && <div className="cbl-ad-label">Advertisement</div>}
      <div className="cbl-ad-box">
        <ins
          ref={ref}
          className="adsbygoogle"
          style={{ display: 'block', position: 'absolute', inset: 0, width: '100%', height: '100%' }}
          data-ad-client={AD_CLIENT}
          data-ad-slot={slot}
        />
      </div>
    </div>
  );
}
