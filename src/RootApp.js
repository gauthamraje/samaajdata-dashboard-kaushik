import React, { useCallback, useEffect, useState } from 'react';
import App from './App';
import LandingPage from './components/LandingPage';

function publicBase() {
  return String(process.env.PUBLIC_URL || '').replace(/\/$/, '');
}

function pathIsMap() {
  const base = publicBase();
  let path = window.location.pathname.replace(/\/$/, '') || '/';
  if (base && path.startsWith(base)) {
    path = path.slice(base.length) || '/';
  }
  return path === '/map' || path.endsWith('/map');
}

/**
 * Build /map URL. opts: { compare?, city?, lat?, lng? }
 * Prefer `city` for Try-city chips (whole-city fitBounds). lat/lng for find/locate.
 * Full navigation keeps MapLibre boot reliable after Home.
 */
function mapHref(opts = {}) {
  const base = publicBase();
  const params = new URLSearchParams();
  if (opts.compare) params.set('compare', '1');
  if (opts.city) params.set('city', String(opts.city));
  if (Number.isFinite(opts.lat) && Number.isFinite(opts.lng)) {
    params.set('lat', Number(opts.lat).toFixed(5));
    params.set('lng', Number(opts.lng).toFixed(5));
  }
  const q = params.toString();
  return `${base}/map${q ? `?${q}` : ''}` || `/map${q ? `?${q}` : ''}`;
}

/**
 * Thin path router: `/` = Home, `/map` = Explore map.
 */
export default function RootApp() {
  const [route, setRoute] = useState(() => (pathIsMap() ? 'map' : 'landing'));

  useEffect(() => {
    const onPop = () => setRoute(pathIsMap() ? 'map' : 'landing');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const goMap = useCallback((opts = {}) => {
    window.location.assign(mapHref(opts));
  }, []);

  if (route === 'map') {
    return <App />;
  }

  return (
    <LandingPage
      onExplore={() => goMap()}
      onCompare={() => goMap({ compare: true })}
      onOpenMap={(opts) => goMap(opts || {})}
    />
  );
}
