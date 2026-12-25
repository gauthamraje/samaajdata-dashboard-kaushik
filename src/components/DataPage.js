import React, { useEffect, useRef, useState } from 'react';
import API_BASE, { MCP_URL, claudeAskUrl, oaqProvidersApiUrl } from '../config';
import { GEO_BASE } from '../geo/boundaries';
import BrandMark from './BrandMark';

/** Cities we highlight on Data — same set as Home “Try” */
const DATA_CITIES = [
  { id: 'bengaluru', name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { id: 'mysuru', name: 'Mysuru', lat: 12.2958, lng: 76.6394 },
  { id: 'chennai', name: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { id: 'delhi', name: 'Delhi', lat: 28.6139, lng: 77.2090 },
  { id: 'jalandhar', name: 'Jalandhar', lat: 31.3260, lng: 75.5762 },
  { id: 'patiala', name: 'Patiala', lat: 30.3398, lng: 76.3869 },
];

/** Category colours — same palette as s1d data page */
const CAT_COLOR = {
  'Public Infrastructure': '#B45309',
  Sanitation: '#0F766E',
  Education: '#65A30D',
  Health: '#EC4899',
  Water: '#0369A1',
  Climate: '#15803D',
  'Agriculture & Rural Development': '#6B7280',
};

const TEST_CATS = {
  'Agriculture & Rural Development': true,
};

/** Everyday names for filter categories */
const PLAIN_CAT = {
  'Public Infrastructure': 'Street problems',
  Sanitation: 'Public toilets',
  Education: 'Schools',
  Health: 'Health centres',
  Water: 'Water at home',
  Climate: 'Trees, rain & air quality',
  'Agriculture & Rural Development': 'Farming and rural',
};

/** Everyday names for subtypes (never show raw “Multi”) */
const PLAIN_TYPE = {
  Infrastructure: 'Street checks',
  Multi: 'Street checks',
  Walkability: 'Footpath checks',
  'Public Toilets': 'Public toilets',
  Schools: 'Schools',
  Facility: 'Health centres',
  'Water Quality': 'Household water checks',
  Trees: 'Trees',
  Rainfall: 'Rain gauges',
  'Air Quality': 'Air quality monitors (OAQ)',
  'Irrigation & Water': 'Test data (to be removed)',
  Toilets: 'Public toilets',
  'Household Audit': 'Household water checks',
  'Water Availability': 'Household water checks',
  'Waste Segregation': 'Waste segregation checks',
  'Waste Audit': 'Waste audits',
  'Drain Audit': 'Drain audits',
  StreetLights: 'Street light checks',
  Roads: 'Road checks',
};

const ASK_EXAMPLES = [
  'Which streets in Bengaluru have potholes?',
  'What do the street checks say about drains in Jayanagar?',
  'How many public toilets are there in South zone?',
];

const OPEN_API_PATHS = [
  '/api/tiles/filters',
  '/api/tiles/{z}/{x}/{y}',
  '/api/tiles/bounds?west=&south=&east=&north=',
  '/api/tiles/bounds/points?type=&west=&south=&east=&north=',
  '/api/point/{id}',
  '/api/compare/metrics?west=&south=&east=&north=',
  '/api/tiles/ninjas/',
  '/api/nukkad/ward?lat=&lng=',
  '/api/oaq/ward?lat=&lng=',
  '/api/oaq/stations',
];

const fmt = (n) => {
  const x = Number(n);
  if (!Number.isFinite(x)) return '—';
  return x.toLocaleString('en-IN');
};

const plainCat = (name) => PLAIN_CAT[name] || name;
const plainType = (name) => PLAIN_TYPE[name] || name;

/** Merge subtypes that share the same everyday name (e.g. Multi + Infrastructure). */
function subtypeLines(subcategories = []) {
  const order = [];
  const counts = {};
  subcategories.forEach((sub) => {
    const label = plainType(sub.name);
    if (!(label in counts)) {
      counts[label] = 0;
      order.push(label);
    }
    counts[label] += Number(sub.count) || 0;
  });
  return order.map((label) => ({ label, count: counts[label] }));
}

async function copyText(text, selectEl) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (selectEl) {
      const range = document.createRange();
      range.selectNodeContents(selectEl);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    return false;
  }
}

function CopyAddressButton({ text, selectRef }) {
  const [status, setStatus] = useState('idle');
  const onCopy = async () => {
    const ok = await copyText(text, selectRef?.current);
    setStatus(ok ? 'copied' : 'failed');
    setTimeout(() => setStatus('idle'), 1500);
  };
  return (
    <button type="button" className="sd-btn sd-btn-ghost sd-btn-sm" onClick={onCopy}>
      {status === 'copied' ? 'Copied' : status === 'failed' ? 'Select & copy' : 'Copy the address'}
    </button>
  );
}

const fmtPop = (n) => {
  const x = Number(n);
  if (!Number.isFinite(x) || x <= 0) return null;
  if (x >= 10_000_000) return `${(x / 10_000_000).toFixed(1)} Cr people`;
  if (x >= 100_000) return `${(x / 100_000).toFixed(1)} L people`;
  return `${x.toLocaleString('en-IN')} people`;
};

/**
 * Data page — show what is on SamaajData and that people can use it.
 * Copy stays plain and citizen-facing (aligned with samaajdata.s1d.me/#/data).
 */
export default function DataPage({ onHome, onExplore, onCompare, onOpenMap, onStories }) {
  const [filters, setFilters] = useState({ loading: true, error: false, total: null, categories: [] });
  const [cityFacts, setCityFacts] = useState({});
  const mcpRef = useRef(null);

  useEffect(() => {
    document.body.classList.add('landing-active');
    return () => document.body.classList.remove('landing-active');
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [res, oaqRes] = await Promise.all([
          fetch(`${API_BASE}/api/tiles/filters`),
          fetch(oaqProvidersApiUrl()).catch(() => null),
        ]);
        const data = await res.json();
        const oaqData = oaqRes && oaqRes.ok ? await oaqRes.json().catch(() => null) : null;
        if (cancelled || !data) return;
        let categories = Array.isArray(data.categories) ? data.categories.map((c) => ({
          ...c,
          subcategories: Array.isArray(c.subcategories) ? [...c.subcategories] : [],
        })) : [];
        let total = Number(data.total) || 0;
        const oaqCount = Number(oaqData?.freshStations) || 0;
        if (oaqCount > 0) {
          total += oaqCount;
          const climateIdx = categories.findIndex((c) => c.name === 'Climate');
          if (climateIdx >= 0) {
            const c = categories[climateIdx];
            categories[climateIdx] = {
              ...c,
              count: (Number(c.count) || 0) + oaqCount,
              subcategories: [...c.subcategories, { name: 'Air Quality', count: oaqCount }],
            };
          } else {
            categories.push({
              name: 'Climate',
              count: oaqCount,
              subcategories: [{ name: 'Air Quality', count: oaqCount }],
            });
          }
        }
        setFilters({
          loading: false,
          error: false,
          total,
          categories,
        });
      } catch {
        if (!cancelled) setFilters((s) => ({ ...s, loading: false, error: true }));
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${GEO_BASE}/city_outlines.geojson`);
        const data = await res.json();
        if (cancelled || !data?.features) return;
        const byId = {};
        data.features.forEach((f) => {
          const id = f?.properties?.city_id;
          if (id) byId[id] = f.properties;
        });
        setCityFacts(byId);
      } catch {
        /* city facts optional */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const goHome = (e) => {
    e?.preventDefault?.();
    onHome?.();
  };

  return (
    <div className="sd-home">
      <a className="sd-skip" href="#sd-content">Skip to content</a>

      <header className="sd-top">
        <BrandMark onClick={goHome} />
        <nav className="sd-nav-desktop" aria-label="Main">
          <button type="button" className="sd-nav-link" onClick={goHome}>Home</button>
          <button type="button" className="sd-nav-link" onClick={() => onExplore?.()}>Explore map</button>
          <button type="button" className="sd-nav-link" onClick={() => onCompare?.()}>Compare wards</button>
          <span className="sd-nav-current">Use the data</span>
          <button type="button" className="sd-nav-link" onClick={() => onStories?.()}>Stories</button>
        </nav>
      </header>

      <main id="sd-content" className="sd-page sd-page-narrow">
        <section className="sd-hero" aria-labelledby="sd-data-title">
          <h1 id="sd-data-title" className="sd-display">Use the data</h1>
          <p className="sd-lead">
            Make it your own: see what is there, ask questions in plain words, or build with it.
          </p>
        </section>

        <section className="sd-sec sd-timely" aria-labelledby="sd-data-timely">
          <h2 id="sd-data-timely">Bengaluru voters by ward</h2>
          <p className="sd-muted" style={{ marginBottom: 14 }}>
            Estimated voter numbers for all 369 wards, as a map, tables and CSV. Not the official
            roll. Booth-to-ward placement by Sarthak and Nukkad (s1d labs), used with permission.
          </p>
          <p className="sd-timely-actions">
            <a className="sd-btn sd-btn-act" href="/bengaluru-voter-list/">
              Find your ward
            </a>
            <a className="sd-linkbtn" href="/bengaluru-voter-stats/">
              Tables &amp; CSV
            </a>
          </p>
        </section>

        <section className="sd-sec" aria-labelledby="sd-data-what">
          <h2 id="sd-data-what">What is in SamaajData</h2>

          {filters.loading ? (
            <div className="sd-skel" aria-hidden="true" />
          ) : null}

          {filters.error ? (
            <p className="sd-muted">Could not load the list right now. Try again in a moment.</p>
          ) : null}

          {!filters.loading && !filters.error && filters.categories.length === 0 ? (
            <p className="sd-muted">No groups to show yet.</p>
          ) : null}

          <ul className="sd-data-list">
            {filters.categories.map((cat) => {
              const color = CAT_COLOR[cat.name] || '#6B7280';
              const lines = subtypeLines(cat.subcategories);
              const isTest = !!TEST_CATS[cat.name];
              return (
                <li key={cat.name} className="sd-data-item">
                  <div className="sd-data-head">
                    <span className="sd-data-dot" style={{ background: color }} aria-hidden />
                    <span className="sd-data-name">{plainCat(cat.name)}</span>
                    <span className="sd-data-count">{fmt(cat.count)} records</span>
                  </div>
                  {isTest ? (
                    <p className="sd-data-test">This group is test data and will be removed.</p>
                  ) : null}
                  {lines.length > 0 ? (
                    <p className="sd-muted sd-data-subs">
                      {lines.map((line, i) => (
                        <React.Fragment key={line.label}>
                          {i > 0 ? ' · ' : null}
                          {line.label} {fmt(line.count)}
                        </React.Fragment>
                      ))}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="sd-sec" aria-labelledby="sd-data-cities">
          <h2 id="sd-data-cities">Cities with coverage</h2>
          <p className="sd-muted" style={{ marginBottom: 14 }}>
            Open a city on the map to see its records and a simple breakup.
          </p>
          <ul className="sd-city-facts">
            {DATA_CITIES.map((city) => {
              const props = cityFacts[city.id] || {};
              const bits = [];
              if (props.wards) bits.push(`${Number(props.wards).toLocaleString('en-IN')} wards`);
              if (props.km2) bits.push(`${Number(props.km2).toLocaleString('en-IN')} km²`);
              const pop = fmtPop(props.pop2011);
              if (pop) bits.push(pop);
              return (
                <li key={city.id}>
                  <button
                    type="button"
                    className="sd-city-fact"
                    onClick={() => onOpenMap?.({ city: city.id, lat: city.lat, lng: city.lng })}
                  >
                    <span className="sd-city-fact-name">{city.name}</span>
                    <span className="sd-city-fact-meta">
                      {bits.length > 0 ? bits.join(' · ') : (props.state || 'Open on the map')}
                    </span>
                    <span className="sd-city-fact-go">Open on map</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="sd-sec sd-builder" aria-labelledby="sd-data-builder">
          <h2 id="sd-data-builder">Ask with AI, or build with it</h2>
          <p className="sd-muted" style={{ marginBottom: 18 }}>
            For people who want to ask in plain words, or wire the same data into their own tools.
          </p>

          <div className="sd-builder-block">
            <h3 id="sd-data-claude">Ask questions with Claude</h3>
            <p>
              SamaajData has its own connector for Claude, so you can ask about its data in plain words.
              You need a Claude account.
            </p>
            <ol className="sd-nlist">
              <li>In Claude, open Settings, then Connectors, and choose “Add custom connector”.</li>
              <li>
                <span>Name it SamaajData and paste this address:</span>
                <div className="sd-copyrow">
                  <code ref={mcpRef} className="sd-code">{MCP_URL}</code>
                  <CopyAddressButton text={MCP_URL} selectRef={mcpRef} />
                </div>
              </li>
              <li>Start a new chat, check that SamaajData is turned on, and ask.</li>
            </ol>

            <p className="sd-try-ask"><b>Try asking:</b></p>
            <ul className="sd-asks">
              {ASK_EXAMPLES.map((q) => (
                <li key={q}>
                  <a href={claudeAskUrl(q)} target="_blank" rel="noopener noreferrer">
                    “{q}”
                  </a>
                </li>
              ))}
            </ul>
            <p className="sd-small">
              Claude can make mistakes. Check the answer against the numbers on the map.
            </p>
          </div>

          <div className="sd-builder-block">
            <h3 id="sd-data-build">Open API</h3>
            <p>The map uses an open API. These are the addresses it calls:</p>
            <ul className="sd-code-list">
              {OPEN_API_PATHS.map((path) => (
                <li key={path}><code>{path}</code></li>
              ))}
            </ul>
            <p className="sd-small">
              Live ward air quality is sourced from{' '}
              <a href="https://oaq.notf.in/documentation/api" target="_blank" rel="noopener noreferrer">
                OAQ (NOTF)
              </a>{' '}
              (CPCB CAAQMS, Google AirView+, OAQ Bengaluru, CSTEP Airnet, Aurassure) and ward civic
              context from{' '}
              <a href="https://nukkad.s1d.me" target="_blank" rel="noopener noreferrer">
                Nukkad
              </a>
              .
            </p>
            <p className="sd-small">
              Please do not call the API in a fast loop. Ask the SamaajData team before heavy use.
            </p>
          </div>
        </section>

        <footer className="sd-foot">
          <p>
            SamaajData: data for active citizens. Street checks by Reap Benefit and partners, next to
            government records.
          </p>
        </footer>
      </main>

      <nav className="sd-tabs sd-tabs-5" aria-label="Main mobile">
        <button type="button" className="sd-tab" onClick={goHome}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
          </svg>
          <span>Home</span>
        </button>
        <button type="button" className="sd-tab" onClick={() => onExplore?.()}>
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
        <span className="sd-tab" aria-current="page">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M4 5h16v14H4z" />
            <path d="M8 9h8M8 13h6" />
          </svg>
          <span>Data</span>
        </span>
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
