import React, { useCallback, useEffect, useState } from 'react';
import App from './App';
import LandingPage from './components/LandingPage';
import DataPage from './components/DataPage';
import StoriesPage from './components/StoriesPage';

function publicBase() {
  return String(process.env.PUBLIC_URL || '').replace(/\/$/, '');
}

function currentPath() {
  const base = publicBase();
  let path = window.location.pathname.replace(/\/$/, '') || '/';
  if (base && path.startsWith(base)) {
    path = path.slice(base.length) || '/';
  }
  return path;
}

function pathRoute() {
  const path = currentPath();
  if (path === '/map' || path.endsWith('/map')) return 'map';
  if (path === '/data' || path.endsWith('/data')) return 'data';
  if (path === '/stories' || path.endsWith('/stories')) return 'stories';
  return 'landing';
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

function siteHref(path) {
  const base = publicBase();
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}` || p;
}

/**
 * Thin path router: `/` Home, `/map` Explore, `/data` Use the data, `/stories` Stories.
 */
export default function RootApp() {
  const [route, setRoute] = useState(() => pathRoute());

  useEffect(() => {
    const onPop = () => setRoute(pathRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const goMap = useCallback((opts = {}) => {
    window.location.assign(mapHref(opts));
  }, []);

  const goHome = useCallback(() => {
    const href = siteHref('/');
    window.history.pushState({}, '', href);
    setRoute('landing');
    window.scrollTo(0, 0);
  }, []);

  const goData = useCallback(() => {
    const href = siteHref('/data');
    window.history.pushState({}, '', href);
    setRoute('data');
    window.scrollTo(0, 0);
  }, []);

  const goStories = useCallback(() => {
    const href = siteHref('/stories');
    window.history.pushState({}, '', href);
    setRoute('stories');
    window.scrollTo(0, 0);
  }, []);

  if (route === 'map') {
    return <App />;
  }

  if (route === 'data') {
    return (
      <DataPage
        onHome={goHome}
        onExplore={() => goMap()}
        onCompare={() => goMap({ compare: true })}
        onOpenMap={(opts) => goMap(opts || {})}
        onStories={goStories}
      />
    );
  }

  if (route === 'stories') {
    return (
      <StoriesPage
        onHome={goHome}
        onExplore={() => goMap()}
        onCompare={() => goMap({ compare: true })}
        onData={goData}
      />
    );
  }

  return (
    <LandingPage
      onExplore={() => goMap()}
      onCompare={() => goMap({ compare: true })}
      onOpenMap={(opts) => goMap(opts || {})}
      onData={goData}
      onStories={goStories}
    />
  );
}
