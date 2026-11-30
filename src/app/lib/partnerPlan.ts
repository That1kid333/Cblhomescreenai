// Paid restaurant plans and the order partners show in (Nov 28, 2026).
// Gold first, then Silver, then Bronze, then partners without a paid plan; ties keep
// their incoming order. A partner with a paid plan is a paid placement, so it is always
// labelled "Sponsored" wherever it shows. Same ranking as the app repo's
// supabase/functions/_shared/partnerPlan.ts and public.partner_plan_rank().

export function planRank(tier: string | null | undefined): number {
  switch ((tier ?? '').toLowerCase()) {
    case 'gold': return 3;
    case 'silver': return 2;
    case 'bronze': return 1;
    default: return 0;
  }
}

export function isPaidPlacement(tier: string | null | undefined): boolean {
  return planRank(tier) > 0;
}

/** The Sponsored top spot above the standard listings is for Silver and Gold only
 *  (Keith, Nov 29, 2026). Bronze is a plain directory listing, still tagged Sponsored. */
export function hasTopSpot(tier: string | null | undefined): boolean {
  return planRank(tier) >= 2;
}

/** Stable: higher plan first, otherwise the list's own order (e.g. nearest first). */
export function sortByPlan<T extends { plan_tier?: string | null }>(list: T[]): T[] {
  return list
    .map((item, i) => ({ item, i }))
    .sort((a, b) => planRank(b.item.plan_tier) - planRank(a.item.plan_tier) || a.i - b.i)
    .map(({ item }) => item);
}
