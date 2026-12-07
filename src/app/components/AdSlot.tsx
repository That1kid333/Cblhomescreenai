import { useEffect, useRef } from 'react';

/**
 * One Google AdSense display ad (publisher ca-pub-7535767218577910).
 *
 * The site is a single-page app, so Auto ads only scans the page it first loads
 * and tends to drop its ad at the very end of the page, below the footer. These
 * fixed slots sit where we want ads in a blog post and ask Google for an ad each
 * time they mount, so moving from post to post fills them again.
 *
 * Slot ids come from AdSense > Ads > By ad unit. Only used on blog posts; the
 * directory and the rest of the site stay ad-free.
 */
export const AD_CLIENT = 'ca-pub-7535767218577910';
export const AD_SLOTS = {
  inPost: '2200203529', // "CBL Blog in-post", responsive display
  sidebar: '4407951500', // "CBL Blog sidebar", responsive display
} as const;

type Props = { slot: string; className?: string; label?: boolean };

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdSlot({ slot, className, label = true }: Props) {
  const ref = useRef<HTMLModElement>(null);

  useEffect(() => {
    const ins = ref.current;
    // An <ins> can only be filled once; skip if Google already took this one.
    if (!ins || ins.getAttribute('data-adsbygoogle-status')) return;
    // A slot hidden by CSS (the sidebar on phones) has no width; asking Google
    // to fill it only wastes a request and logs an error.
    if (ins.offsetWidth === 0) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers or a slot with no width throw here. The page must not break.
    }
  }, []);

  return (
    <div className={`cbl-ad ${className ?? ''}`}>
      {label && <div className="cbl-ad-label">Advertisement</div>}
      <ins
        ref={ref}
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={AD_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
