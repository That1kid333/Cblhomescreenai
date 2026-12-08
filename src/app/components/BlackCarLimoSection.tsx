import { useEffect, useState } from 'react';
import { ridesClient } from '../lib/supabase/ridesClient';
import { APP_URL } from '../lib/constants';
import blackSuv from '../../assets/black-suv.webp';

/**
 * Black Car & Limo Services on the Transportation page (Keith, Nov 16 2026).
 *
 * Local companies that hold a Black Car & Limo Services membership in the app. Each
 * card opens that company's page on app.citybucketlist.com, where the rider books with and
 * pays the company directly. CityBucketList lists them; it does not dispatch, price or take
 * payment for them, and the section says so on the same screen as the cards.
 *
 * The list comes from the app database's public function
 * public_black_car_limo_listings(), which only returns published listings of companies with
 * a live membership. Until that function exists, or while no company is listed, the section
 * shows a sample listing tagged SAMPLE beside a "your black car service could be here"
 * invitation (Keith, Dec 8 2026), so riders never see an empty grid. The sample is not a
 * link and goes away once the first listing is published.
 *
 * Uses the page's own .band / .section-eyebrow / .section-h2 styles, so it must be rendered
 * inside <main className="cbl-transport">.
 */

type Listing = {
  id: number;
  company_name: string;
  about: string | null;
  service_area: string | null;
  vehicles: string | null;
  logo_url: string | null;
  puc_number: string | null;
};

const LISTING_URL = `${APP_URL}/black-car-limo`;
const COMPANY_SIGNUP_URL = `${APP_URL}/black-car-limo/signup`;
const MAX_CARDS = 6;

const httpsOnly = (url: string | null): string | null => {
  if (!url) return null;
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
};

const CSS = `
.cbl-transport .bcl-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:16px; margin-bottom:20px; }
.cbl-transport .bcl-card {
  display:flex; gap:14px; align-items:flex-start; text-decoration:none; color:inherit;
  background:#141414; border:1px solid rgba(255,255,255,.08);
  border-radius:18px 0 18px 0; padding:18px;
  transition:transform .25s, border-color .25s;
}
.cbl-transport .bcl-card:hover { transform:translateY(-3px); border-color:rgba(201,151,66,.5); }
.cbl-transport .bcl-logo {
  flex:none; width:56px; height:56px; border-radius:12px; background:#000;
  border:1px solid rgba(255,255,255,.12); display:flex; align-items:center; justify-content:center;
  overflow:hidden; color:#C99742; font-weight:900; font-size:20px;
}
.cbl-transport .bcl-logo img { width:100%; height:100%; object-fit:contain; }
.cbl-transport .bcl-card h3 { font-size:18px; font-weight:800; line-height:1.2; margin:0 0 4px; }
.cbl-transport .bcl-card p { color:#A8A8A8; font-size:14px; line-height:1.5; margin:0; text-wrap:pretty; }
.cbl-transport .bcl-card p.bcl-puc { color:#8A8A8A; font-size:13px; margin-top:4px; }
.cbl-transport .bcl-actions { display:flex; flex-wrap:wrap; gap:12px; align-items:center; }
.cbl-transport .bcl-btn {
  display:inline-flex; align-items:center; justify-content:center; min-height:46px; padding:0 22px;
  border-radius:999px; border:1.5px solid #C99742; color:#C99742; text-decoration:none;
  font-weight:800; font-size:14px; letter-spacing:.12em; text-transform:uppercase;
  transition:background .2s, color .2s;
}
.cbl-transport .bcl-btn:hover { background:#C99742; color:#000; }
.cbl-transport .bcl-btn.solid { background:#C99742; color:#000; }
.cbl-transport #black-car-limo .band-inner { position:relative; }
.cbl-transport .bcl-suv { position:absolute; top:-6px; right:0; width:260px; height:auto; pointer-events:none; }
@media (min-width: 961px) {
  .cbl-transport #black-car-limo .section-h2,
  .cbl-transport #black-car-limo .section-lede { max-width:calc(100% - 300px); }
}
@media (max-width: 960px) { .cbl-transport .bcl-suv { position:static; display:block; width:58%; max-width:260px; margin:0 0 14px; } }
.cbl-transport .bcl-note { color:#8A8A8A; font-size:13px; line-height:1.5; margin-top:16px; max-width:62ch; text-wrap:pretty; }
.cbl-transport .bcl-empty { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; align-items:start; margin-bottom:4px; max-width:880px; }
.cbl-transport .bcl-card.bcl-sample { position:relative; border:1px dashed rgba(201,151,66,.55); }
.cbl-transport .bcl-card.bcl-sample:hover { transform:none; }
.cbl-transport .bcl-card.bcl-sample h3 { padding-right:72px; text-transform:uppercase; }
.cbl-transport .bcl-pill {
  position:absolute; top:14px; right:14px; border:1px solid rgba(201,151,66,.6); background:rgba(201,151,66,.14);
  color:#C99742; border-radius:999px; padding:2px 9px; font-size:11px; font-weight:800; letter-spacing:.14em;
}
.cbl-transport .bcl-logo.bcl-logo-sample { border:1px dashed rgba(201,151,66,.7); font-size:10px; font-weight:800; letter-spacing:.08em; line-height:1.15; text-align:center; }
.cbl-transport .bcl-invite {
  border:1px solid rgba(201,151,66,.5); border-radius:18px 0 18px 0; padding:18px;
  background:linear-gradient(180deg,rgba(201,151,66,.10),#141414 65%);
}
.cbl-transport .bcl-invite .bcl-kicker { color:#C99742; font-size:12px; font-weight:800; letter-spacing:.14em; text-transform:uppercase; margin:0 0 6px; }
.cbl-transport .bcl-invite h3 { font-size:20px; font-weight:900; line-height:1.1; text-transform:uppercase; margin:0 0 8px; text-wrap:balance; }
.cbl-transport .bcl-invite p { color:#A8A8A8; font-size:14px; line-height:1.5; margin:0 0 8px; text-wrap:pretty; }
.cbl-transport .bcl-invite p.bcl-price { color:#fff; font-weight:700; margin-bottom:14px; }
@media (max-width: 960px) { .cbl-transport .bcl-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width: 760px) { .cbl-transport .bcl-empty { grid-template-columns:minmax(0,1fr); } }
@media (max-width: 640px) {
  .cbl-transport .bcl-grid { grid-template-columns:minmax(0,1fr); }
  .cbl-transport .bcl-actions { flex-direction:column; align-items:stretch; }
}
`;

export function BlackCarLimoSection() {
  const [listings, setListings] = useState<Listing[]>([]);

  useEffect(() => {
    let alive = true;
    // rpc() resolves with { data, error }; an error (the function is not deployed yet, or the
    // network failed) is treated as "no companies listed" so the page still renders.
    ridesClient.rpc('public_black_car_limo_listings').then(({ data, error }) => {
      if (!alive || error || !Array.isArray(data)) return;
      setListings(data as Listing[]);
    });
    return () => {
      alive = false;
    };
  }, []);

  const hasListings = listings.length > 0;

  return (
    <section className="band" id="black-car-limo" style={{ borderTop: '1px solid rgba(255,255,255,.06)' }}>
      <style>{CSS}</style>
      <div className="band-inner">
        <img className="bcl-suv" src={blackSuv} alt="" aria-hidden="true" width={971} height={500} loading="lazy" />
        <div className="section-eyebrow">local companies</div>
        <h2 className="section-h2">
          <span style={{ whiteSpace: 'nowrap' }}>Black Car</span> <span style={{ whiteSpace: 'nowrap' }}>&amp; Limo</span>{' '}
          <span className="it">book directly with them</span>
        </h2>
        <p className="section-lede">
          {hasListings
            ? 'Airport runs, corporate travel, weddings and nights out. Pick a company, then book with them and pay them directly.'
            : 'Local black car and limo companies are joining now. Here is how a listing will\u00a0look.'}
        </p>

        {hasListings && (
          <div className="bcl-grid">
            {listings.slice(0, MAX_CARDS).map((l) => {
              const logo = httpsOnly(l.logo_url);
              return (
                <a className="bcl-card" key={l.id} href={`${LISTING_URL}/${l.id}?src=listing`}>
                  <span className="bcl-logo" aria-hidden="true">
                    {logo ? <img src={logo} alt="" loading="lazy" /> : l.company_name.trim().charAt(0).toUpperCase()}
                  </span>
                  <span>
                    <h3>{l.company_name}</h3>
                    {l.service_area && <p>{l.service_area}</p>}
                    {l.vehicles && <p>{l.vehicles}</p>}
                    {l.puc_number && <p className="bcl-puc">PA PUC certificate {l.puc_number}</p>}
                  </span>
                </a>
              );
            })}
          </div>
        )}

        {!hasListings && (
          <div className="bcl-empty">
            <div className="bcl-card bcl-sample" aria-label="Sample listing, not a real company">
              <span className="bcl-pill">SAMPLE</span>
              <span className="bcl-logo bcl-logo-sample" aria-hidden="true">
                YOUR
                <br />
                LOGO
              </span>
              <span>
                <h3>Your company name</h3>
                <p>Airport runs, corporate travel, weddings and nights&nbsp;out.</p>
                <p>Your city and&nbsp;airport</p>
                <p>Sedans, SUVs, limos and party&nbsp;buses</p>
              </span>
            </div>
            <div className="bcl-invite">
              <p className="bcl-kicker">For companies</p>
              <h3>Your black car service could be&nbsp;here</h3>
              <p>Be the first company riders see. Get your own page, QR code and link, and keep your own&nbsp;dispatch.</p>
              <p className="bcl-price">$35 a month or $299 a year, first 30 days&nbsp;free.</p>
              <a className="bcl-btn solid" href={COMPANY_SIGNUP_URL}>
                List your company
              </a>
            </div>
          </div>
        )}

        {hasListings && (
          <div className="bcl-actions">
            <a className="bcl-btn solid" href={`${LISTING_URL}?src=listing`}>
              See all companies
            </a>
            <a className="bcl-btn" href={COMPANY_SIGNUP_URL}>
              List your company
            </a>
          </div>
        )}

        <p className="bcl-note">
          {hasListings ? (
            <>Listed companies are paying members of CityBucketList.com LLC. You book with the company and pay the company&nbsp;directly.</>
          ) : (
            <>The sample above shows how a listing looks. It is not a real&nbsp;company.</>
          )}
        </p>
      </div>
    </section>
  );
}
