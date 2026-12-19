import React, { useEffect, useState } from 'react';
import API_BASE from '../config';
import BrandMark from './BrandMark';

/** Cities for “Try:” — live map deep-links (same coords as map app). */
const TRY_CITIES = [
  { id: 'bengaluru', name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { id: 'mysuru', name: 'Mysuru', lat: 12.2958, lng: 76.6394 },
  { id: 'chennai', name: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { id: 'delhi', name: 'Delhi', lat: 28.6139, lng: 77.2090 },
  { id: 'jalandhar', name: 'Jalandhar', lat: 31.3260, lng: 75.5762 },
  { id: 'patiala', name: 'Patiala', lat: 30.3398, lng: 76.3869 },
];

const fmt = (n) => {
  const x = Number(n);
  if (!Number.isFinite(x)) return '—';
  if (x >= 10_000_000) return `${(x / 10_000_000).toFixed(1)} Cr`;
  if (x >= 100_000) return `${(x / 100_000).toFixed(1)} L`;
  if (x >= 10_000) return `${Math.round(x / 1000)}K`;
  return x.toLocaleString('en-IN');
};

function subCount(categories, catName, subName) {
  const cat = (categories || []).find((c) => c.name === catName);
  if (!cat) return 0;
  const sub = (cat.subcategories || []).find((s) => s.name === subName);
  return sub ? Number(sub.count) || 0 : 0;
}

/**
 * Home front door — layout/copy aligned with samaajdata.s1d.me; live filters API.
 */
export default function LandingPage({ onExplore, onCompare, onOpenMap, onData, onStories }) {
  const openMap = onOpenMap || ((opts) => onExplore?.(opts));

  const [stats, setStats] = useState({
    loading: true,
    total: null,
    checks: null,
    schools: null,
    health: null,
  });
  const [findQ, setFindQ] = useState('');
  const [findBusy, setFindBusy] = useState(false);
  const [findErr, setFindErr] = useState('');

  useEffect(() => {
    document.body.classList.add('landing-active');
    return () => document.body.classList.remove('landing-active');
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/tiles/filters`);
        const data = await res.json();
        if (cancelled || !data) return;
        const cats = data.categories || [];
        const checks =
          subCount(cats, 'Public Infrastructure', 'Multi') +
          subCount(cats, 'Public Infrastructure', 'Infrastructure');
        setStats({
          loading: false,
          total: data.total,
          checks,
          schools: subCount(cats, 'Education', 'Schools'),
          health: subCount(cats, 'Health', 'Facility'),
        });
      } catch {
        if (!cancelled) setStats((s) => ({ ...s, loading: false }));
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const goCity = (city) => {
    // Prefer city id so Explore fitBounds the whole municipal outline (not street zoom).
    openMap({ city: city.id, lat: city.lat, lng: city.lng });
  };

  const onFindSubmit = async (e) => {
    e.preventDefault();
    const q = findQ.trim();
    if (q.length < 2) return;
    setFindBusy(true);
    setFindErr('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`,
        { headers: { Accept: 'application/json' } }
      );
      const data = await res.json();
      const hit = Array.isArray(data) && data[0];
      if (!hit) {
        setFindErr('Could not find that place. Try a colony, area or city name.');
        return;
      }
      openMap({ lat: parseFloat(hit.lat), lng: parseFloat(hit.lon) });
    } catch {
      setFindErr('Search failed. Check your connection and try again.');
    } finally {
      setFindBusy(false);
    }
  };

  const onLocate = () => {
    setFindErr('');
    if (!navigator.geolocation) {
      setFindErr('Location is not available in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => openMap({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setFindErr('Could not get your location. Allow location access or search instead.'),
      { enableHighAccuracy: false, timeout: 12000 }
    );
  };

  const ways = [
    {
      key: 'map',
      title: 'Explore the map',
      text: 'Start from all of India, pick your city, and zoom in to your street.',
      onClick: () => openMap(),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" />
          <path d="M9 4v14M15 6v14" />
        </svg>
      ),
    },
    {
      key: 'compare',
      title: 'Compare wards',
      text: 'Put two wards side by side with the same numbers.',
      onClick: () => onCompare?.(),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M5 20V10M12 20V4M19 20v-7" />
        </svg>
      ),
    },
    {
      key: 'data',
      title: 'Use the data',
      text: 'See what is on SamaajData, ask in plain words, or build with it.',
      onClick: () => onData?.(),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M4 5h16v14H4z" />
          <path d="M8 9h8M8 13h6" />
        </svg>
      ),
    },
    {
      key: 'stories',
      title: 'Stories of impact',
      text: 'Read how citizens fixed problems where they live.',
      onClick: () => onStories?.(),
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M5 4h14v16H5z" />
          <path d="M8 8h8M8 12h8M8 16h5" />
        </svg>
      ),
    },
  ];

  return (
    <div className="sd-home">
      <a className="sd-skip" href="#sd-content">Skip to content</a>

      <header className="sd-top">
        <BrandMark onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
        <nav className="sd-nav-desktop" aria-label="Main">
          <span className="sd-nav-current">Home</span>
          <button type="button" className="sd-nav-link" onClick={() => openMap()}>Explore map</button>
          <button type="button" className="sd-nav-link" onClick={() => onCompare?.()}>Compare wards</button>
          <button type="button" className="sd-nav-link" onClick={() => onData?.()}>Use the data</button>
          <button type="button" className="sd-nav-link" onClick={() => onStories?.()}>Stories</button>
        </nav>
      </header>

      <main id="sd-content" className="sd-page">
        <div className="sd-hero-grid">
        <section className="sd-hero" aria-labelledby="sd-hero-title">
          <h1 id="sd-hero-title" className="sd-display">What is your neighbourhood really like?</h1>
          <p className="sd-lead">
            Street checks by citizens, next to government records. See what people found on the ground
            near you, and what you can do about it.
          </p>

          <form className="sd-find" onSubmit={onFindSubmit} role="search">
            <label htmlFor="sd-find-q" className="sd-vh">Find your area</label>
            <span className="sd-find-i">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                id="sd-find-q"
                type="search"
                autoComplete="off"
                placeholder="Type your colony, area or city"
                value={findQ}
                onChange={(e) => setFindQ(e.target.value)}
                disabled={findBusy}
              />
            </span>
            <button type="submit" className="sd-btn sd-btn-act" disabled={findBusy || findQ.trim().length < 2}>
              {findBusy ? 'Searching…' : 'Find your area'}
            </button>
          </form>

          <p className="sd-try">
            Try:{' '}
            {TRY_CITIES.map((c, i) => (
              <React.Fragment key={c.id}>
                {i > 0 ? ' · ' : null}
                <button type="button" className="sd-try-link" onClick={() => goCity(c)}>{c.name}</button>
              </React.Fragment>
            ))}
          </p>
          <p className="sd-try">
            <button type="button" className="sd-linkbtn" onClick={onLocate}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <circle cx="12" cy="12" r="7" />
                <circle cx="12" cy="12" r="2" fill="currentColor" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
              <span>Use my location</span>
            </button>
          </p>
          {findErr ? <p className="sd-find-err" role="alert">{findErr}</p> : null}
        </section>

        {/* News card: one story at a time. Remove when the story is over. */}
        <section className="sd-news" aria-labelledby="sd-news-title">
          <img
            className="sd-news-map"
            src={`${process.env.PUBLIC_URL || ''}/home/bengaluru-wards.svg`}
            alt=""
            width={1000}
            height={979}
            decoding="async"
          />
          <div className="sd-news-copy">
            <p className="sd-news-tag">Bengaluru · In the news</p>
            <h2 id="sd-news-title">Which ward is your booth in?</h2>
            <p className="sd-news-text">
              City elections are coming. Your voter list shows your booth, but not your ward.
            </p>
            <a className="sd-btn sd-btn-act sd-news-btn" href="/bengaluru-voter-list/">Find my ward</a>
            <p className="sd-news-note">Our estimates, not the official list</p>
          </div>
        </section>
        </div>

        <section className="sd-stats" aria-label="Coverage figures">
          {[
            { n: stats.total, label: 'records on SamaajData', sub: 'from citizens and government', hi: true },
            { n: stats.checks, label: 'street checks by citizens', sub: 'potholes, garbage, flooding, lights' },
            { n: stats.schools, label: 'schools', sub: 'from UDISE+ records' },
            { n: stats.health, label: 'health centres', sub: 'from government records' },
          ].map((s) => (
            <div key={s.label} className="sd-stat">
              <p className={`sd-stat-n${s.hi ? ' hi' : ''}`}>{stats.loading ? '…' : fmt(s.n)}</p>
              <p className="sd-stat-l">{s.label}</p>
              <p className="sd-stat-s">{s.sub}</p>
            </div>
          ))}
        </section>

        <section className="sd-sec" aria-labelledby="sd-two-kinds">
          <h2 id="sd-two-kinds">Two kinds of data, side by side</h2>
          <div className="sd-cols">
            <div className="sd-col">
              <h3>Made by citizens</h3>
              <p>
                Street checks, household water checks and tree surveys by students, fellows and
                volunteers. They show what life on the street is like: potholes, garbage piles,
                flooding, broken lights.
              </p>
            </div>
            <div className="sd-col">
              <h3>From government</h3>
              <p>
                Schools (UDISE+), health centres, public toilets and other public records. They show
                what the state says exists.
              </p>
            </div>
          </div>
          <p className="sd-together">
            Put them together: an area can have three schools on paper, and a street check that says
            the road to them floods every monsoon.
          </p>
        </section>

        <section className="sd-sec sd-compare-preview" aria-labelledby="sd-compare-preview">
          <div className="sd-compare-layout">
            <div className="sd-compare-copy">
              <h2 id="sd-compare-preview">See how Compare works</h2>
              <p className="sd-muted">
                Pick two wards and read the same numbers side by side — schools, health centres, street checks, and more.
              </p>
              <button type="button" className="sd-btn sd-btn-act sd-compare-cta" onClick={() => onCompare?.()}>
                Compare wards
              </button>
            </div>
            <button
              type="button"
              className="sd-compare-shot"
              onClick={() => onCompare?.()}
              aria-label="Open Compare wards"
            >
              <img
                src={`${process.env.PUBLIC_URL || ''}/home/compare-preview.jpg`}
                alt="Compare wards scorecard showing Ward A and Ward B side by side with nearby counts"
                width={864}
                height={1152}
                loading="lazy"
                decoding="async"
              />
              <span className="sd-compare-shot-cta">
                Compare wards
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M5 12h14M13 5l7 7-7 7" />
                </svg>
              </span>
            </button>
          </div>
        </section>

        <section className="sd-sec sd-purpose" aria-labelledby="sd-purpose">
          <h2 id="sd-purpose">Why SamaajData exists</h2>
          <p>
            SamaajData is for citizens who choose to act. When you want to fix a pothole, map a dump,
            or understand flooding near you, you need more than intent — you need data, community,
            and solutions, so civic action can start anywhere, by anyone.
          </p>
          <p className="sd-muted">
            An initiative of Reap Benefit, grown from the Solve Ninja movement of young citizens
            mapping and improving neighbourhoods across India.
          </p>
        </section>

        <section className="sd-sec" aria-labelledby="sd-ways">
          <h2 id="sd-ways">What you can do here</h2>
          <div className="sd-ways">
            {ways.map((w) => (
              <button key={w.key} type="button" className="sd-way" onClick={w.onClick}>
                <span className="sd-wi" aria-hidden>{w.icon}</span>
                <span className="sd-way-copy">
                  <b>{w.title}</b>
                  <span>{w.text}</span>
                </span>
                <svg className="sd-way-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M5 12h14M13 5l7 7-7 7" />
                </svg>
              </button>
            ))}
          </div>
        </section>

        <section className="sd-first">
          <h2>Most streets have never been checked</h2>
          <p>One afternoon with two friends is enough to check a street. Your check becomes the newest record for it.</p>
          <button type="button" className="sd-btn sd-btn-act" onClick={() => openMap()}>
            Find a street near you
          </button>
        </section>

        <footer className="sd-foot">
          <p>
            SamaajData: data for active citizens. Street checks by Reap Benefit and partners, next to
            government records.
          </p>
          <p className="sd-foot-contact">
            Contact:{' '}
            <a href="mailto:hello@samaajdata.org">hello@samaajdata.org</a>
          </p>
        </footer>
      </main>

      <nav className="sd-tabs sd-tabs-5" aria-label="Main mobile">
        <span className="sd-tab" aria-current="page">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
          </svg>
          <span>Home</span>
        </span>
        <button type="button" className="sd-tab" onClick={() => openMap()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" />
            <path d="M9 4v14M15 6v14" />
          </svg>
          <span>Map</span>
        </button>
        <button type="button" className="sd-tab" onClick={() => onCompare?.()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M5 20V10M12 20V4M19 20v-7" />
          </svg>
          <span>Compare</span>
        </button>
        <button type="button" className="sd-tab" onClick={() => onData?.()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M4 5h16v14H4z" />
            <path d="M8 9h8M8 13h6" />
          </svg>
          <span>Data</span>
        </button>
        <button type="button" className="sd-tab" onClick={() => onStories?.()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M5 4h14v16H5z" />
            <path d="M8 8h8M8 12h8M8 16h5" />
          </svg>
          <span>Stories</span>
        </button>
      </nav>
    </div>
  );
}
