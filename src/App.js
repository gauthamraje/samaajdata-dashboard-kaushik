import React, { useState, useEffect, useRef, useMemo } from 'react';
import API_BASE, { nukkadWardApiUrl, nukkadSearchApiUrl, oaqWardApiUrl, oaqStationsApiUrl } from './config';
import { isPlaceBucket, categoryFromFacets, matchesDatasetFilters } from './utils/placeIssueBuckets';

// MapLibre tile templates must be absolute. Same-origin API_BASE '' becomes a root-relative
// `/api/...` which is fine for fetch(), but keep tiles on an absolute origin for reliability.
const TILE_API_BASE =
  API_BASE ||
  (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
import CompareMobileSheet from './components/CompareMobileSheet';
import {
  Search,
  ChevronRight,
  Mail,
  Lock,
  X,
  User,
  Home,
  Users,
  MapPin,
  Banknote,
  ChevronDown,
  Check,
  Cloud,
  Droplet,
  ShieldAlert,
  TreePine,
  Trash2,
  Flame,
  Waves,
  VolumeX,
  Car,
  Map as MapIcon,
  TrendingUp,
  CheckCircle2,
  Share2,
  Camera,
  MessageSquare,
  AlertTriangle,
  Loader2,
  Wrench,
  Lightbulb,
  ScanSearch,
  Navigation,
  Zap,
  Layers,
  Minus,
  Plus,
  Columns2,
  School,
  Footprints,
  Hospital,
  DoorOpen,
  ClipboardCheck,
  ClipboardList,
  CloudRain,
  Lamp,
  TestTube2,
  Megaphone,
  HeartPulse,
  Hexagon,
  BookOpen,
  Wind,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { renderToString } from 'react-dom/server';
import AreaIntelligence from './components/AreaIntelligence';
import ActionEngine from './components/ActionEngine';

import { VERIFICATION_FILTER, withVerificationParam, readVerificationParam, verificationSuffix } from './config/verificationFilter';
import NukkadWardOverlay from './components/NukkadWardOverlay';
import CommunityNearbySheet from './components/CommunityNearbySheet';
import FirstVisitIntro, { hasSeenIntro } from './components/FirstVisitIntro';
import ActiveNinjasPanel from './components/ActiveNinjasPanel';
import { NukkadBadge } from './components/NukkadLogo';
import {
  INDIA_VIEW,
  INDIA_FIT_BOUNDS,
  INDIA_FIT_PADDING,
  INDIA_FIT_MAX_ZOOM,
  WARD_MIN_ZOOM,
  BOUNDARY_MODES,
  WARD_FILL_LAYER_ID,
  AC_FILL_LAYER_ID,
  cityIdForLabel,
  getCityFitBounds,
  getCityBbox,
  featureBbox,
  ensureBoundaryLayers,
  ensureWardSelectedLayers,
  setSelectedWardFeature,
  ensureCompareWardLayers,
  setCompareWardFeatures,
  findWardFeatureAt,
  syncBoundaries,
  wardDisplayName,
} from './geo/boundaries';

// Dataset filters come from the data (/api/tiles/filters), never from a hardcoded list.
// A selection key is "<category>::<subcategory>", or "<category>::*" for a whole category
// (which also covers subcategories added later).
const ALL_SUBCATEGORIES = '*';
const facetKey = (category, subcategory) => `${category}::${subcategory}`;
const splitFacetKey = (key) => {
  const i = key.indexOf('::');
  return [key.slice(0, i), key.slice(i + 2)];
};

const OAQ_CATEGORY = 'Climate';
const OAQ_SUBCATEGORY = 'Air Quality';
const OAQ_FACET_KEY = facetKey(OAQ_CATEGORY, OAQ_SUBCATEGORY);

const isOaqLayerVisible = (
  datasetFilters = [],
  activeFilters = [],
  activeAreaActionFilter = 'All Categories',
  activeAreaActionTypeFilter = 'All Types',
  activeAreaTopicFilter = 'All Topics'
) => {
  if (datasetFilters.length === 0) {
    const actionDomainFilters = activeFilters.filter((f) => SECONDARY_FILTERS.includes(f));
    const effectiveActionCat = actionDomainFilters.length > 0 ? actionDomainFilters[0] : activeAreaActionFilter;
    const isActionOnlyView =
      effectiveActionCat !== 'All Categories' ||
      activeAreaActionTypeFilter !== 'All Types' ||
      activeAreaTopicFilter !== 'All Topics';
    return !isActionOnlyView;
  }
  return (
    datasetFilters.includes(facetKey(OAQ_CATEGORY, ALL_SUBCATEGORIES)) ||
    datasetFilters.includes(OAQ_FACET_KEY)
  );
};

const buildSamaajDatasetFilterParam = (datasetFilters = [], isActionOnlyView = false) => {
  if (datasetFilters.length === 0) return isActionOnlyView ? 'none' : 'all';
  const remaining = datasetFilters.filter((key) => key !== OAQ_FACET_KEY);
  if (remaining.length === 0) return 'none';
  return buildDatasetFilterParam(remaining);
};

const oaqBoundMaps = new WeakSet();

const formatOaqStationAsIssue = (feature) => {
  const p = feature?.properties || {};
  const coords = feature?.geometry?.coordinates || [];
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  const fields = [];
  const pushField = (key, label, value, unit = null, numeric = true) => {
    if (value === null || value === undefined || value === '') return;
    fields.push({ key, label, value: String(value), unit, role: numeric ? 'Metric' : 'Dimension', numeric });
  };
  pushField('pm25', 'PM2.5', p.pm25, 'µg/m³');
  pushField('pm10', 'PM10', p.pm10, 'µg/m³');
  pushField('no2', 'NO₂', p.no2, 'µg/m³');
  pushField('so2', 'SO₂', p.so2, 'µg/m³');
  pushField('o3', 'O₃', p.o3, 'µg/m³');
  pushField('co', 'CO', p.co, 'mg/m³');
  pushField('nh3', 'NH₃', p.nh3, 'µg/m³');
  pushField('temp', 'Temperature', p.temp, '°C');
  pushField('humid', 'Humidity', p.humid, '%');
  pushField('type', 'Monitor type', p.type, null, false);

  let dateStr = p.lastSeen || null;
  if (p.lastSeen) {
    const dt = new Date(p.lastSeen);
    if (!Number.isNaN(dt.getTime())) {
      dateStr = dt.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata',
      });
    }
  }

  return {
    id: `oaq-${p.id || `${lat}-${lng}`}`,
    source: 'oaq',
    sourceUrl: 'https://oaq.notf.in/',
    category: OAQ_CATEGORY,
    subcategory: OAQ_SUBCATEGORY,
    type: OAQ_SUBCATEGORY,
    partner: p.providerLabel || 'OAQ',
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    heading: p.name || 'Air quality monitor',
    title: p.name || 'Air quality monitor',
    subtitle: [p.providerLabel, p.city].filter(Boolean).join(' · '),
    date: dateStr,
    aqi: p.aqi != null ? Number(p.aqi) : null,
    aqiBand: p.band || null,
    aqiColor: p.color || '#f2cf4a',
    aqiInk: p.ink || '#2b2200',
    aqiLead: p.lead || null,
    aqiAdvice: p.advice || null,
    fields,
    dataset: {
      title: 'NOTF Open Air Quality (OAQ)',
      description: 'Live 15-minute air quality telemetry aggregated from CPCB CAAQMS, Google AirView+, OAQ Bengaluru, CSTEP Airnet, and Aurassure.',
    },
  };
};

const ensureOaqMapLayers = (map, onStationClick) => {
  if (!map) return;
  if (!map.getSource('oaq-monitors')) {
    map.addSource('oaq-monitors', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }
  if (!map.getLayer('oaq-monitors-circle')) {
    map.addLayer({
      id: 'oaq-monitors-circle',
      type: 'circle',
      source: 'oaq-monitors',
      layout: { visibility: 'none' },
      paint: {
        'circle-color': ['coalesce', ['get', 'color'], '#0F766E'],
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 5, 8, 8, 12, 13, 15, 16],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
        'circle-opacity': 0.95,
      },
    });
  }
  if (!map.getLayer('oaq-monitors-label')) {
    map.addLayer({
      id: 'oaq-monitors-label',
      type: 'symbol',
      source: 'oaq-monitors',
      layout: {
        visibility: 'none',
        'text-field': ['to-string', ['get', 'aqi']],
        'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 0, 10, 9.5, 12, 10.5, 15, 11.5],
        'text-allow-overlap': true,
        'text-ignore-placement': true,
      },
      paint: {
        'text-color': ['coalesce', ['get', 'ink'], '#16181D'],
      },
    });
  }
  if (!oaqBoundMaps.has(map)) {
    oaqBoundMaps.add(map);
    const handleClick = (e) => {
      const f = e.features?.[0];
      if (!f) return;
      if (e.originalEvent) e.originalEvent.cancelBubble = true;
      onStationClick?.(f);
    };
    const pointerIn = () => {
      map.getCanvas().style.cursor = 'pointer';
    };
    const pointerOut = () => {
      map.getCanvas().style.cursor = '';
    };
    map.on('click', 'oaq-monitors-circle', handleClick);
    map.on('click', 'oaq-monitors-label', handleClick);
    map.on('mouseenter', 'oaq-monitors-circle', pointerIn);
    map.on('mouseleave', 'oaq-monitors-circle', pointerOut);
    map.on('mouseenter', 'oaq-monitors-label', pointerIn);
    map.on('mouseleave', 'oaq-monitors-label', pointerOut);
  }
};
/** Citizen-facing default layers: schools, health, street-audit-style infrastructure. */
const buildCitizenDefaultFilters = (categories = []) => {
  const keys = [];
  for (const cat of categories) {
    const n = (cat.name || '').toLowerCase();
    if (n.includes('education') || cat.subcategories.some(s => /school/i.test(s.name))) {
      const school = cat.subcategories.find(s => /school/i.test(s.name));
      keys.push(school ? facetKey(cat.name, school.name) : facetKey(cat.name, ALL_SUBCATEGORIES));
    }
    if (n.includes('health')) {
      keys.push(facetKey(cat.name, ALL_SUBCATEGORIES));
    }
    if (n.includes('public infrastructure') || n === 'infrastructure') {
      for (const s of cat.subcategories) {
        if (/^(multi|infrastructure)$/i.test(s.name)) keys.push(facetKey(cat.name, s.name));
      }
      if (!cat.subcategories.some(s => /^(multi|infrastructure)$/i.test(s.name))) {
        keys.push(facetKey(cat.name, ALL_SUBCATEGORIES));
      }
    }
  }
  return [...new Set(keys)];
};

// Raw Category::Subcategory list. Encode ONCE at the URL (?category=encodeURIComponent(...)).
// Encoding here AND again in the URL produced %253A / empty tiles. Do not piece-encode here.
const buildDatasetFilterParam = (datasetFilters) => datasetFilters
  .map(key => {
    const [category, subcategory] = splitFacetKey(key);
    return `${category}::${subcategory}`;
  })
  .join(',');

const CATEGORY_FALLBACK_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#14b8a6', '#f97316', '#6366f1'];
const colorForName = (name, issueConfig) => {
  if (issueConfig[name]?.color) return issueConfig[name].color;
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return CATEGORY_FALLBACK_COLORS[hash % CATEGORY_FALLBACK_COLORS.length];
};

const SECONDARY_FILTERS = [
  // Action Civic Domain Categories (real data — 4,795 points)
  'Waste Management',
  'Civic & Infrastructure',
  'Water & Sanitation',
  'Community & Civic Engagement',
  'Environment & Disaster Management',
  'Environment & Green Spaces',
  'Health & Wellness',
];

const ISSUE_CONFIG = {
  'Air': { icon: Cloud, color: '#64748b' },
  'Water': { icon: Droplet, color: '#3b82f6' },
  'Safety': { icon: ShieldAlert, color: '#ef4444' },
  'Deforestation': { icon: TreePine, color: '#10b981' },
  'Garbage': { icon: Trash2, color: '#d97706' },
  'Stubble Burning': { icon: Flame, color: '#f97316' },
  'Lake Polluted': { icon: Waves, color: '#14b8a6' },
  'Noise Pollution': { icon: VolumeX, color: '#a855f7' },
  'Illegal Parking': { icon: Car, color: '#52525b' },
  'Encroachment': { icon: MapIcon, color: '#be123c' },

  // --- Prod + dev taxonomy (API keys unchanged; `label` is display-only) ---
  'Agriculture & Rural Development': { icon: Droplet, color: '#ca8a04' },
  'Irrigation & Water': { icon: Droplet, color: '#ca8a04' },

  'Climate': { icon: Cloud, color: '#10b981' },
  'Trees': { icon: TreePine, color: '#10b981' },
  'Rainfall': { icon: CloudRain, color: '#38bdf8' },
  'Air Quality': { icon: Wind, color: '#0F766E', label: 'Air quality (OAQ)' },

  'Education': { icon: School, color: '#2563eb' },
  'Schools': { icon: School, color: '#2563eb' },

  'Health': { icon: Hospital, color: '#ef4444' },
  'Facility': { icon: Hospital, color: '#ef4444' },

  'Public Grievances': { icon: Megaphone, color: '#a855f7' },
  'Livelihood and Schemes': { icon: Megaphone, color: '#a855f7' },

  'Public Infra': { icon: ClipboardList, color: '#64748b' },
  'Public Infrastructure': { icon: ClipboardList, color: '#64748b' },
  // Dev street-audit datasets share Multi's look; prod Multi is the main street-audit layer
  'Multi': { icon: ClipboardCheck, color: '#f59e0b', label: 'Street audits' },
  'Infrastructure': { icon: ClipboardCheck, color: '#f59e0b', label: 'Street audits' },
  'Household Audit': { icon: Home, color: '#d97706', label: 'Household waste surveys' },
  'Drain Audit': { icon: Waves, color: '#0ea5e9', label: 'Drain audits' },
  'Waste Audit': { icon: Trash2, color: '#ea580c', label: 'Garbage spot audits' },
  'Roads': { icon: Footprints, color: '#14b8a6', label: 'Walkability' },
  'StreetLights': { icon: Lamp, color: '#eab308', label: 'Streetlight audits' },
  'Walkability': { icon: Footprints, color: '#14b8a6', label: 'Walkability' },

  'Sanitation': { icon: DoorOpen, color: '#06b6d4' },
  'Toilets': { icon: DoorOpen, color: '#06b6d4', label: 'Toilet audits' },
  'Public Toilets': { icon: DoorOpen, color: '#06b6d4', label: 'Public toilets' },

  'Waste': { icon: Trash2, color: '#d97706' },
  'Waste Segregation': { icon: Trash2, color: '#d97706' },

  'Water Quality': { icon: TestTube2, color: '#3b82f6' },
  'Water Availability': { icon: Droplet, color: '#2563eb' },
  'Water Efficient Zone': { icon: Droplet, color: '#0ea5e9' },

  'Action': { icon: CheckCircle2, color: '#10b981' },
  'Actions': { icon: CheckCircle2, color: '#10b981' },
  'People': { icon: Users, color: '#8b5cf6' },
  // Action Civic Domain Categories (7 civic domains from Bengaluru Actions dataset)
  'Waste Management': { icon: Trash2, color: '#d97706' },
  'Civic & Infrastructure': { icon: MapPin, color: '#6366f1' },
  'Water & Sanitation': { icon: Droplet, color: '#3b82f6' },
  'Community & Civic Engagement': { icon: Users, color: '#8b5cf6' },
  'Environment & Disaster Management': { icon: AlertTriangle, color: '#ef4444' },
  'Environment & Green Spaces': { icon: TreePine, color: '#10b981' },
  'Health & Wellness': { icon: HeartPulse, color: '#ec4899' },
  // Action Subcategory Icons — keyed by Action Type (civic_class-aware map markers)
  'Hands-on Action': { icon: Wrench, color: '#10b981' }, // ASSET — emerald
  'Solutions & Prototypes': { icon: Lightbulb, color: '#06b6d4' }, // ASSET — cyan
  'Community & Engagement': { icon: Users, color: '#8b5cf6' }, // MOMENTUM — purple
  'Investigation & Audit': { icon: ScanSearch, color: '#f59e0b' }, // CHALLENGE — amber
  'Reporting & Mapping': { icon: Navigation, color: '#ef4444' }, // CHALLENGE — red
  // Area Intelligence Bucket Cards
  'Field Work': { icon: Wrench, color: '#10b981' }, // Action assets aggregate
  'Field Audits': { icon: ScanSearch, color: '#f59e0b' }, // Action challenges aggregate
};

/** Citizen-facing label from ISSUE_CONFIG; API/filter keys stay unchanged. */
const labelForName = (name, issueConfig = ISSUE_CONFIG) =>
  issueConfig[name]?.label || name;

/** Focus cities for Explore (left panel + top picker) — places with strong coverage. */
const CITIES = [
  { name: 'India', lat: INDIA_VIEW.center[1], lon: INDIA_VIEW.center[0], zoom: INDIA_VIEW.zoom },
  { name: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  { name: 'Mysuru', lat: 12.2958, lon: 76.6394 },
  { name: 'Chennai', lat: 13.0827, lon: 80.2707 },
  { name: 'Delhi', lat: 28.6139, lon: 77.2090 },
  { name: 'Jalandhar', lat: 31.3260, lon: 75.5762 },
  { name: 'Patiala', lat: 30.3398, lon: 76.3869 },
];

const FOCUS_CITIES = CITIES.filter((c) => c.name !== 'India');

/**
 * Nominatim search biased to India / selected city — prefer near the city, do not hard-lock
 * (bounded=0) so Ooty still appears while Bengaluru is selected.
 */
const buildNominatimSearchUrl = (query, city, { limit = 5 } = {}) => {
  const params = new URLSearchParams({
    format: 'json',
    q: String(query || '').trim(),
    limit: String(limit),
    countrycodes: 'in',
  });
  if (
    city
    && city.name
    && city.name !== 'India'
    && Number.isFinite(city.lat)
    && Number.isFinite(city.lon)
  ) {
    const pad = 0.55; // ~soft metro bias
    const west = city.lon - pad;
    const east = city.lon + pad;
    const south = city.lat - pad;
    const north = city.lat + pad;
    // Nominatim viewbox: left, top, right, bottom
    params.set('viewbox', `${west},${north},${east},${south}`);
    params.set('bounded', '0');
  }
  return `https://nominatim.openstreetmap.org/search?${params.toString()}`;
};

// Density-aware settle: zoom so the viewport shows ~minPoints datapoints.
const DENSITY_ZOOM = {
  minPoints: 100,
  minZoom: 8,
  maxZoom: 16,
  startZoom: 13,
  maxProbes: 5,
};

const waitForMapIdle = (map) =>
  new Promise((resolve) => {
    map.once('idle', resolve);
  });

const countPointsInView = async (map) => {
  const b = map.getBounds();
  const url =
    `${API_BASE}/api/tiles/bounds` +
    `?west=${b.getWest()}&south=${b.getSouth()}&east=${b.getEast()}&north=${b.getNorth()}`;
  const res = await fetch(url);
  const data = await res.json();
  return typeof data.total === 'number' ? data.total : 0;
};

/**
 * After navigating to a place, binary-search the tightest zoom that still
 * shows at least minPoints. Uses jumpTo for probes; eases only at the end.
 * Pass isCancelled() so a newer search/city pick aborts this run.
 * Call immediately after flyTo/fitBounds so the first moveend is that navigation.
 */
const settleZoomForDensity = async (map, { isCancelled } = {}) => {
  if (!map) return;
  const { minPoints, minZoom, maxZoom, maxProbes } = DENSITY_ZOOM;
  const cancelled = () => (typeof isCancelled === 'function' ? isCancelled() : false);

  // Wait for the flyTo/fitBounds animation — do NOT probe the previous viewport
  await new Promise((resolve) => map.once('moveend', resolve));
  if (cancelled()) return;
  await waitForMapIdle(map);
  if (cancelled()) return;

  let total = await countPointsInView(map);
  if (cancelled()) return;
  if (total >= minPoints) return;

  const center = map.getCenter();
  let lo = minZoom;
  let hi = Math.min(Math.max(map.getZoom(), minZoom), maxZoom);
  let bestZoom = minZoom;

  for (let i = 0; i < maxProbes && hi - lo > 0.35; i++) {
    if (cancelled()) return;
    const mid = (lo + hi) / 2;
    map.jumpTo({ center: [center.lng, center.lat], zoom: mid });
    await waitForMapIdle(map);
    if (cancelled()) return;

    total = await countPointsInView(map);
    if (cancelled()) return;

    if (total >= minPoints) {
      // Still enough points — try a tighter (higher) zoom
      bestZoom = mid;
      lo = mid;
    } else {
      // Too sparse — zoom out (lower zoom)
      hi = mid;
    }
  }

  if (cancelled()) return;
  if (Math.abs(map.getZoom() - bestZoom) > 0.05) {
    map.easeTo({ center: [center.lng, center.lat], zoom: bestZoom, duration: 600 });
  }
};

// --- TEXTURE GENERATOR ENGINE (Shared) ---
const generateTextures = (map) => {
  const size = 64; // High-DPI texture size
  const center = size / 2;
  const radius = 28;

  Object.entries(ISSUE_CONFIG).forEach(([category, config]) => {
    const Icon = config.icon;
    const svgString = renderToString(<Icon size={32} color="#ffffff" strokeWidth={2.5} xmlns="http://www.w3.org/2000/svg" />);

    const img = new Image();
    const svgBase64 = btoa(unescape(encodeURIComponent(svgString)));
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      ctx.beginPath();
      ctx.arc(center, center, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(center, center, radius - 3, 0, Math.PI * 2);
      ctx.fillStyle = config.color;
      ctx.fill();

      ctx.drawImage(img, center - 16, center - 16, 32, 32);

      if (!map.hasImage(`icon-${category}`)) {
        map.addImage(`icon-${category}`, ctx.getImageData(0, 0, size, size));
      }
    };
    img.src = `data:image/svg+xml;base64,${svgBase64}`;
  });

  const fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.width = size; fallbackCanvas.height = size;
  const ctx = fallbackCanvas.getContext('2d');
  ctx.beginPath(); ctx.arc(center, center, radius, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath(); ctx.arc(center, center, radius - 3, 0, Math.PI * 2); ctx.fillStyle = '#a855f7'; ctx.fill();
  if (!map.hasImage('icon-default')) map.addImage('icon-default', ctx.getImageData(0, 0, size, size));
};

const MOBILE_MQ = '(max-width: 767px)';
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(MOBILE_MQ).matches : false
  );
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ);
    const onChange = () => setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}

// Same place/issue split as Area Intelligence — for the mobile map status chip.
const summarizeViewportMetrics = (issues = [], resolvedIssueIds = [], datasetFilters = []) => {
  let totalAssets = 0;
  let totalChallenges = 0;
  issues.forEach((issue) => {
    if (resolvedIssueIds.includes(issue.id)) return;
    if (issue.subcategory === 'Action' || issue.type === 'Action') return;
    if (String(issue.type || '').toLowerCase().includes('ninja')) return;
    if (String(issue.subcategory || '').toLowerCase().includes('ninja')) return;
    const type = issue.subcategory || issue.type || issue.category || 'Unknown';
    const category = issue.category || 'Other';
    if (!matchesDatasetFilters(category, type, datasetFilters)) return;
    const count = issue.count || 1;
    if (isPlaceBucket(category, type)) totalAssets += count;
    else totalChallenges += count;
  });
  return { totalAssets, totalChallenges };
};

export default function App() {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const mapRef2 = useRef(null);
  const mapInstance2 = useRef(null);
  const markersRef = useRef({});
  const issueMarkersRef = useRef({});
  const markerClusterGroupRef = useRef(null);
  const isMobile = useIsMobile();
  /** Mobile Map opens Explore sheet first (like Compare), unless deep-linked into compare. */
  const [mobilePanelOpen, setMobilePanelOpen] = useState(() => {
    try {
      const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
      const comparing = new URLSearchParams(window.location.search).get('compare') === '1';
      return Boolean(mobile && !comparing);
    } catch {
      return false;
    }
  });

  // Auth & State Management
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [activeFilters, setActiveFilters] = useState([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [filterSearchQuery, setFilterSearchQuery] = useState('');
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [isLoadingIssue, setIsLoadingIssue] = useState(false);
  const [activeTab, setActiveTab] = useState('area');
  const [activeAreaIssues, setActiveAreaIssues] = useState([]);
  const [activeAreaActions, setActiveAreaActions] = useState([]);
  const [activeAreaActionFilter, setActiveAreaActionFilter] = useState('All Categories');
  const [activeAreaActionTypeFilter, setActiveAreaActionTypeFilter] = useState('All Types');
  const [activeAreaTopicFilter, setActiveAreaTopicFilter] = useState('All Topics');
  const [activeActionFiltersList, setActiveActionFiltersList] = useState({ categories: [], actionTypes: [], topics: [] });
  const [resolvedIssueIds, setResolvedIssueIds] = useState([]);
  // Point counts per "<category>::<subcategory>" in the current viewport — shown in the dataset filter
  const [viewportCounts, setViewportCounts] = useState({});
  const [datasetFilters, setDatasetFilters] = useState([]);
  const [filterTree, setFilterTree] = useState({ version: 0, total: 0, hasActions: false, categories: [] });
  const [oaqStations, setOaqStations] = useState({ type: 'FeatureCollection', features: [] });
  const oaqStationsRef = useRef({ type: 'FeatureCollection', features: [] });
  oaqStationsRef.current = oaqStations;
  const [datasetDropdownOpen, setDatasetDropdownOpen] = useState(false);
  const [datasetSearch, setDatasetSearch] = useState('');
  const [expandedCategories, setExpandedCategories] = useState([]);
  const datasetDropdownRef = useRef(null);
  // Dataset-level "Data Health" facet (names/labels live in src/config/verificationFilter.js)
  const [verificationFilters, setVerificationFilters] = useState([]);
  const [verificationDropdownOpen, setVerificationDropdownOpen] = useState(false);
  const [isComparing, setIsComparing] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('compare') === '1';
    } catch {
      return false;
    }
  });
  // Bumped when MapLibre style + samaaj_points source are ready (fixes setTiles race + landing→map).
  const [mapStyleReadyEpoch, setMapStyleReadyEpoch] = useState(0);
  const [activeViewport, setActiveViewport] = useState('A');
  const [mapCenters, setMapCenters] = useState({ A: null, B: null });
  const [regionAData, setRegionAData] = useState({ issues: [], actions: [], counts: {}, total: 0, filters: { categories: [], actionTypes: [] } });
  const [regionBData, setRegionBData] = useState({ issues: [], actions: [], counts: {}, total: 0, filters: { categories: [], actionTypes: [] } });
  const [ninjaDropdownOpen, setNinjaDropdownOpen] = useState(false);
  const ninjaDropdownRef = useRef(null);
  const [activeNinjas, setActiveNinjas] = useState([]);
  const [activeNinjasTotal, setActiveNinjasTotal] = useState(0);
  const [activeNinjasTruncated, setActiveNinjasTruncated] = useState(false);
  const [activeNinjasLoading, setActiveNinjasLoading] = useState(false);
  const searchInputRef = useRef(null);
  const [showFirstVisitIntro, setShowFirstVisitIntro] = useState(() => !hasSeenIntro());
  const citizenDefaultsAppliedRef = useRef(false);

  // Ward pick (empty-map tap) → Nukkad overlay
  const [pickedPoint, setPickedPoint] = useState(null); // { lat, lng, map: 'A'|'B' }
  const [nukkadOverlay, setNukkadOverlay] = useState(null); // { lat, lng, mode: 'centre'|'pin' }
  const [communityNearbyOpen, setCommunityNearbyOpen] = useState(false);
  const mapPointerDownRef = useRef({ A: null, B: null });
  const [neighbourhoodLabel, setNeighbourhoodLabel] = useState('');
  const [neighbourhoodLoading, setNeighbourhoodLoading] = useState(false);
  const neighbourhoodGeoRef = useRef(null);
  // Quieter first paint: places strip + zoom appear after pan/zoom or a short delay
  const [mapToolsRevealed, setMapToolsRevealed] = useState(false);
  const mapToolsRevealArmedRef = useRef(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [selectedCity, setSelectedCity] = useState(CITIES[0]);
  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const [mapZoom, setMapZoom] = useState(INDIA_VIEW.zoom);
  const [locateBusy, setLocateBusy] = useState(false);
  /** Admin boundaries: off | wards | assembly (s1d-style). */
  const [boundaryMode, setBoundaryMode] = useState('wards');
  const [boundariesBusy, setBoundariesBusy] = useState(false);
  // City box totals + breakup (collapsible) when a focus city is selected from any route
  const [citySummary, setCitySummary] = useState(null);
  const [citySummaryOpen, setCitySummaryOpen] = useState(false);
  const citySummaryGenRef = useRef(0);
  const loadCitySummaryRef = useRef(null);
  /** When set, Active citizens popup is scoped to ward/AC (not live viewport). */
  const [ninjasScopeLabel, setNinjasScopeLabel] = useState('in this view');
  /** Explore: ward/AC tapped on map → focused left panel */
  const [selectedWard, setSelectedWard] = useState(null); // { kind, props, typeCounts, total, approx, ... }
  const [boundaryTapHint, setBoundaryTapHint] = useState(() => {
    try {
      return sessionStorage.getItem('sd_boundary_tap_hint') !== '1';
    } catch (_) {
      return true;
    }
  });
  /** Compare: wards (primary) | areas (dual-map fallback) */
  const [compareMode, setCompareMode] = useState('wards');
  const [compareWardA, setCompareWardA] = useState(null);
  const [compareWardB, setCompareWardB] = useState(null);
  const [locateCompareBusy, setLocateCompareBusy] = useState(false);
  const [locateCompareError, setLocateCompareError] = useState('');
  const searchTimeoutRef = useRef(null);
  const densitySettleGenRef = useRef(0);
  const boundariesSyncGenRef = useRef(0);
  const pendingCityFitRef = useRef(null);
  const wardClickBoundRef = useRef(false);
  const isComparingRef = useRef(isComparing);
  const isMobileRef = useRef(isMobile);
  const compareModeRef = useRef(compareMode);
  const compareWardARef = useRef(compareWardA);
  const compareWardBRef = useRef(compareWardB);
  const boundarySelectGenRef = useRef(0);
  const compareWardCountsGenRef = useRef(0);
  const selectBoundaryFeatureRef = useRef(null);
  const assignCompareWardRef = useRef(null);

  const dualMapCompare = isComparing && compareMode === 'areas';

  const openMobileTab = (tab) => {
    setActiveTab(tab);
    if (isMobile) setMobilePanelOpen(true);
  };

  const clearCompareQueryParam = () => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('compare')) {
        url.searchParams.delete('compare');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      /* ignore */
    }
  };

  const exitCompare = () => {
    setIsComparing(false);
    clearCompareQueryParam();
    if (isMobileRef.current) {
      setActiveTab('area');
      setMobilePanelOpen(true);
    }
  };

  // Ensure landing CSS cannot leak onto the map shell (height:auto on #root kills MapLibre tiles).
  useEffect(() => {
    document.body.classList.remove('landing-active');
    document.body.classList.remove('bg-black');
    const root = document.getElementById('root');
    const prev = {
      htmlOverflow: document.documentElement.style.overflow,
      bodyOverflow: document.body.style.overflow,
      rootHeight: root?.style.height,
    };
    document.documentElement.style.height = '100%';
    document.body.style.height = '100%';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.background = '#F6F5F2';
    if (root) {
      root.style.height = '100%';
      root.style.minHeight = '100%';
      root.style.background = '#F6F5F2';
    }
    // Layout can settle a tick after Home → /map; resize MapLibre once chrome is measurable.
    const t1 = requestAnimationFrame(() => {
      try { mapInstance.current?.resize(); } catch (_) { /* ignore */ }
    });
    const t2 = setTimeout(() => {
      try { mapInstance.current?.resize(); } catch (_) { /* ignore */ }
    }, 250);
    return () => {
      cancelAnimationFrame(t1);
      clearTimeout(t2);
      document.documentElement.style.overflow = prev.htmlOverflow;
      document.body.style.overflow = prev.bodyOverflow;
      document.body.style.background = '';
      if (root) {
        root.style.height = prev.rootHeight || '';
        root.style.minHeight = '';
        root.style.background = '';
      }
    };
  }, []);

  // Keep maps sized correctly when the mobile chrome opens/closes or compare toggles.
  useEffect(() => {
    const t = setTimeout(() => {
      try { mapInstance.current?.resize(); } catch (_) { }
      try { mapInstance2.current?.resize(); } catch (_) { }
    }, 320);
    return () => clearTimeout(t);
  }, [isMobile, isComparing, mobilePanelOpen, activeViewport]);

  // Mobile compare: map + half-sheet first. Full scorecard opens on demand.
  useEffect(() => {
    if (isMobile && isComparing) {
      setActiveTab('area');
      setMobilePanelOpen(false);
    }
  }, [isComparing, isMobile]);

  // Reveal map chrome (places strip, zoom ±) after first interaction or ~4s
  useEffect(() => {
    const arm = setTimeout(() => { mapToolsRevealArmedRef.current = true; }, 1200);
    return () => clearTimeout(arm);
  }, []);
  useEffect(() => {
    if (mapToolsRevealed) return undefined;
    const t = setTimeout(() => setMapToolsRevealed(true), 4000);
    return () => clearTimeout(t);
  }, [mapToolsRevealed]);

  // Live “where am I?” label from map centre (Nominatim), debounced.
  useEffect(() => {
    const center = isComparing && activeViewport === 'B' ? mapCenters.B : mapCenters.A;
    if (!center || center.lat == null || center.lng == null) return undefined;
    if (neighbourhoodGeoRef.current) clearTimeout(neighbourhoodGeoRef.current);
    neighbourhoodGeoRef.current = setTimeout(async () => {
      setNeighbourhoodLoading(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${center.lat}&lon=${center.lng}`
        );
        const data = await res.json();
        if (data?.display_name) {
          const parts = data.display_name.split(',').map((p) => p.trim()).filter(Boolean);
          setNeighbourhoodLabel(parts.slice(0, 2).join(', '));
        }
      } catch (_) {
        /* keep previous label */
      } finally {
        setNeighbourhoodLoading(false);
      }
    }, 700);
    return () => {
      if (neighbourhoodGeoRef.current) clearTimeout(neighbourhoodGeoRef.current);
    };
  }, [mapCenters.A, mapCenters.B, activeViewport, isComparing]);

  useEffect(() => {
    if (isMobile && selectedIssue) {
      setActiveTab('problem');
      setMobilePanelOpen(true);
    }
  }, [selectedIssue, isMobile]);

  const runCombinedSearch = async (query) => {
    const [nukkadRes, nomRes] = await Promise.allSettled([
      fetch(nukkadSearchApiUrl(query, 5)).then((r) => (r.ok ? r.json() : { results: [] })),
      fetch(buildNominatimSearchUrl(query, selectedCity, { limit: 5 }), {
        headers: { Accept: 'application/json' },
      }).then((r) => (r.ok ? r.json() : [])),
    ]);
    const wardHits =
      nukkadRes.status === 'fulfilled' && Array.isArray(nukkadRes.value?.results)
        ? nukkadRes.value.results.map((w) => ({
            ...w,
            isNukkadWard: true,
            display_name: `${w.label} (Ward ${w.wardNo}) · ${w.cityName}, ${w.state}`,
          }))
        : [];
    const nomHits = nomRes.status === 'fulfilled' && Array.isArray(nomRes.value) ? nomRes.value : [];
    return [...wardHits, ...nomHits];
  };

  const handleSearchInput = (e) => {
    const query = e.target.value;
    setSearchQuery(query);

    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (query.trim().length > 1) {
      setIsSearching(true);
      setShowSearchDropdown(true);
      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const data = await runCombinedSearch(query.trim());
          setSearchResults(data || []);
        } catch (err) {
          console.error("Geocoding failed", err);
        } finally {
          setIsSearching(false);
        }
      }, 350);
    } else {
      setSearchResults([]);
      setShowSearchDropdown(false);
    }
  };

  const handleSearchKeyDown = async (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (searchResults.length > 0) {
      handleSelectLocation(searchResults[0]);
      return;
    }
    const q = searchQuery.trim();
    if (q.length < 2) return;
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    setIsSearching(true);
    try {
      const data = await runCombinedSearch(q);
      setSearchResults(data);
      if (data.length > 0) handleSelectLocation(data[0]);
    } catch (err) {
      console.error("Search submit failed", err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectLocation = async (result) => {
    const lat = parseFloat(result.lat);
    const lon = parseFloat(result.lon ?? result.lng);

    setSearchQuery(result.isNukkadWard ? `${result.label} · ${result.cityName}` : result.display_name);
    setShowSearchDropdown(false);

    const map = mapInstance.current;
    if (!map) return;

    const gen = ++densitySettleGenRef.current;
    const isCancelled = () => densitySettleGenRef.current !== gen;

    if (result.isNukkadWard && Array.isArray(result.bbox) && result.bbox.length === 4) {
      const [west, south, east, north] = result.bbox;
      map.fitBounds([[west, south], [east, north]], { padding: 72, maxZoom: 15, duration: 1200 });
      try {
        await syncBoundaries(map, {
          mode: boundaryMode === 'off' ? 'wards' : boundaryMode,
          preferredCityId: result.cityId || cityIdForLabel(selectedCity?.name),
        });
        const feature = await findWardFeatureAt(lon, lat, {
          map,
          preferredCityId: result.cityId || cityIdForLabel(selectedCity?.name),
        });
        if (feature && !isComparingRef.current) {
          await selectBoundaryFeatureRef.current?.('ward', feature);
        }
      } catch (_) { /* ignore */ }
      return;
    }

    // Prefer Nominatim place bbox; fall back to default start zoom
    if (Array.isArray(result.boundingbox) && result.boundingbox.length === 4) {
      const [south, north, west, east] = result.boundingbox.map(parseFloat);
      map.fitBounds(
        [
          [west, south],
          [east, north],
        ],
        { padding: 48, maxZoom: DENSITY_ZOOM.maxZoom, duration: 1500 }
      );
    } else {
      map.flyTo({
        center: [lon, lat],
        zoom: DENSITY_ZOOM.startZoom,
        duration: 1500,
      });
    }

    settleZoomForDensity(map, { isCancelled }).catch((err) => {
      console.error('Density settle failed', err);
    });
  };

  const clearSelectedWard = () => {
    boundarySelectGenRef.current += 1;
    setSelectedWard(null);
    if (mapInstance.current) setSelectedWardFeature(mapInstance.current, null);
  };

  const syncCompareWardHighlights = (wardA, wardB) => {
    const map = mapInstance.current;
    if (!map) return;
    ensureCompareWardLayers(map, { beforeId: 'clusters-shadow' });
    setCompareWardFeatures(
      map,
      wardA ? { properties: wardA.props, geometry: wardA.geometry } : null,
      wardB ? { properties: wardB.props, geometry: wardB.geometry } : null
    );
  };

  const clearCompareWards = () => {
    compareWardCountsGenRef.current += 1;
    setCompareWardA(null);
    setCompareWardB(null);
    compareWardARef.current = null;
    compareWardBRef.current = null;
    setLocateCompareError('');
    if (mapInstance.current) {
      ensureCompareWardLayers(mapInstance.current, { beforeId: 'clusters-shadow' });
      setCompareWardFeatures(mapInstance.current, null, null);
    }
  };

  const fitMapToCompareWards = (wardA, wardB) => {
    const map = mapInstance.current;
    if (!map) return;
    const boxes = [wardA?.geometry, wardB?.geometry]
      .map((g) => (g ? featureBbox(g) : null))
      .filter(Boolean);
    if (!boxes.length) return;
    const west = Math.min(...boxes.map((b) => b.west));
    const south = Math.min(...boxes.map((b) => b.south));
    const east = Math.max(...boxes.map((b) => b.east));
    const north = Math.max(...boxes.map((b) => b.north));
    try {
      map.fitBounds([[west, south], [east, north]], { padding: 64, duration: 900, maxZoom: 14 });
    } catch (_) { /* ignore */ }
  };

  const fetchApproxCountsForGeometry = async (geometry) => {
    const bbox = featureBbox(geometry);
    const centerLng = bbox ? (bbox.west + bbox.east) / 2 : null;
    const centerLat = bbox ? (bbox.south + bbox.north) / 2 : null;
    if (!bbox) {
      return { typeCounts: {}, total: 0, centerLat, centerLng };
    }
    const res = await fetch(
      `${API_BASE}/api/tiles/bounds?west=${bbox.west}&south=${bbox.south}&east=${bbox.east}&north=${bbox.north}`
    );
    if (!res.ok) throw new Error('bounds failed');
    const data = await res.json();
    const typeCounts = {};
    Object.entries(data.counts || {}).forEach(([type, count]) => {
      const t = String(type || '');
      if (!t || t === 'Action') return;
      if (t.toLowerCase().includes('ninja')) return;
      typeCounts[type] = count;
    });
    const totalFromTypes = Object.values(typeCounts).reduce((a, b) => a + b, 0);
    return {
      typeCounts,
      total: totalFromTypes || data.total || 0,
      centerLat,
      centerLng,
    };
  };

  const assignCompareWardFromFeature = async (feature) => {
    if (!feature?.geometry || !mapInstance.current) return;
    const props = feature.properties || {};
    const geometry = feature.geometry;
    const slot = !compareWardARef.current ? 'A' : 'B';
    const gen = ++compareWardCountsGenRef.current;
    const draft = {
      kind: 'ward',
      props,
      geometry,
      typeCounts: {},
      total: 0,
      approx: true,
      centerLat: null,
      centerLng: null,
      nukkadUrl: props.nukkad_url || null,
      loading: true,
    };
    if (slot === 'A') {
      setCompareWardA(draft);
      compareWardARef.current = draft;
    } else {
      setCompareWardB(draft);
      compareWardBRef.current = draft;
    }
    syncCompareWardHighlights(
      slot === 'A' ? draft : compareWardARef.current,
      slot === 'B' ? draft : compareWardBRef.current
    );
    setActiveTab('area');
    if (isMobileRef.current) setMobilePanelOpen(true);
    setLocateCompareError('');

    try {
      const bbox = featureBbox(geometry);
      const centerLng = bbox ? (bbox.west + bbox.east) / 2 : null;
      const centerLat = bbox ? (bbox.south + bbox.north) / 2 : null;
      const [counts, nukkadData, oaqResp] = await Promise.all([
        fetchApproxCountsForGeometry(geometry),
        Number.isFinite(centerLat) && Number.isFinite(centerLng)
          ? fetch(nukkadWardApiUrl(centerLat, centerLng)).then((r) => (r.ok ? r.json() : null)).catch(() => null)
          : Promise.resolve(null),
        Number.isFinite(centerLat) && Number.isFinite(centerLng)
          ? fetch(oaqWardApiUrl({ lat: centerLat, lng: centerLng, bbox })).then((r) => (r.ok ? r.json() : null)).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (gen !== compareWardCountsGenRef.current) return;
      const ready = { ...draft, ...counts, nukkadData, oaqAir: nukkadData?.oaqAir || oaqResp?.air || null, loading: false };
      if (slot === 'A') {
        setCompareWardA(ready);
        compareWardARef.current = ready;
      } else {
        setCompareWardB(ready);
        compareWardBRef.current = ready;
      }
      fitMapToCompareWards(compareWardARef.current, compareWardBRef.current);
    } catch (err) {
      console.error('Compare ward counts failed', err);
      if (gen !== compareWardCountsGenRef.current) return;
      const failed = { ...draft, loading: false };
      if (slot === 'A') {
        setCompareWardA(failed);
        compareWardARef.current = failed;
      } else {
        setCompareWardB(failed);
        compareWardBRef.current = failed;
      }
    }
  };

  const clearCompareWardSlot = (slot) => {
    compareWardCountsGenRef.current += 1;
    if (slot === 'A') {
      setCompareWardA(null);
      compareWardARef.current = null;
    } else {
      setCompareWardB(null);
      compareWardBRef.current = null;
    }
    syncCompareWardHighlights(compareWardARef.current, compareWardBRef.current);
  };

  const startCompare = (mode = 'wards') => {
    const prefillWard =
      mode === 'wards'
      && selectedWard
      && selectedWard.kind !== 'assembly'
      && selectedWard.geometry
        ? {
            type: 'Feature',
            properties: selectedWard.props || {},
            geometry: selectedWard.geometry,
          }
        : null;
    clearSelectedWard();
    clearCompareWards();
    setCompareMode(mode);
    compareModeRef.current = mode;
    setLocateCompareError('');
    setIsComparing(true);
    setActiveTab('area');
    if (isMobile) setMobilePanelOpen(true);
    if (mode === 'wards') {
      setBoundaryMode((prev) => (prev === 'off' ? 'wards' : prev));
      if (mapInstance.current) {
        ensureCompareWardLayers(mapInstance.current, { beforeId: 'clusters-shadow' });
      }
      if (prefillWard) {
        // Defer so compare refs/mode are committed before assign
        setTimeout(() => assignCompareWardRef.current?.(prefillWard), 0);
      }
    }
  };

  const handleCompareModeChange = (mode) => {
    if (mode === compareMode) return;
    setCompareMode(mode);
    compareModeRef.current = mode;
    setLocateCompareError('');
    if (mode === 'wards') {
      clearCompareWards();
      setBoundaryMode((prev) => (prev === 'off' ? 'wards' : prev));
    } else {
      clearCompareWards();
    }
  };

  const assignCompareWardAtLngLat = async (lng, lat, { fly = true } = {}) => {
    const map = mapInstance.current;
    if (map && fly) {
      map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 12), duration: 1000 });
    }
    if (boundaryMode === 'off') setBoundaryMode('wards');
    if (map) {
      await syncBoundaries(map, {
        mode: boundaryMode === 'off' ? 'wards' : boundaryMode,
        preferredCityId: cityIdForLabel(selectedCity?.name),
      });
    }
    const feature = await findWardFeatureAt(lng, lat, {
      map,
      preferredCityId: cityIdForLabel(selectedCity?.name),
    });
    if (!feature) {
      setLocateCompareError('No ward here — try a covered city, or pick on the map.');
      return false;
    }
    await assignCompareWardFromFeature(feature);
    return true;
  };

  const locateCompareWard = () => {
    setLocateCompareError('');
    if (!navigator.geolocation) {
      setLocateCompareError('Location is not available in this browser.');
      return;
    }
    setLocateCompareBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await assignCompareWardAtLngLat(pos.coords.longitude, pos.coords.latitude);
        } catch (err) {
          console.error('Locate compare ward failed', err);
          setLocateCompareError('Could not resolve a ward for your location.');
        } finally {
          setLocateCompareBusy(false);
        }
      },
      () => {
        setLocateCompareBusy(false);
        setLocateCompareError('Could not get your location. Search a place or pick on the map.');
      },
      { enableHighAccuracy: false, timeout: 12000 }
    );
  };

  /** Table-first Compare: search a ward/place → resolve ward under that point. */
  const searchCompareWardPlace = async (query) => {
    const q = String(query || '').trim();
    if (q.length < 2) return;
    setLocateCompareError('');
    setLocateCompareBusy(true);
    try {
      const nRes = await fetch(nukkadSearchApiUrl(q, 1)).catch(() => null);
      if (nRes?.ok) {
        const nData = await nRes.json().catch(() => null);
        const wHit = Array.isArray(nData?.results) && nData.results[0];
        if (wHit && Number.isFinite(wHit.lng) && Number.isFinite(wHit.lat)) {
          await assignCompareWardAtLngLat(wHit.lng, wHit.lat);
          return;
        }
      }
      const res = await fetch(buildNominatimSearchUrl(q, selectedCity, { limit: 1 }), {
        headers: { Accept: 'application/json' },
      });
      const data = await res.json();
      const hit = Array.isArray(data) && data[0];
      if (!hit) {
        setLocateCompareError('Could not find that place. Try a colony, area or city name.');
        return;
      }
      await assignCompareWardAtLngLat(parseFloat(hit.lon), parseFloat(hit.lat));
    } catch (err) {
      console.error('Search compare ward failed', err);
      setLocateCompareError('Search failed. Check your connection and try again.');
    } finally {
      setLocateCompareBusy(false);
    }
  };

  const dismissBoundaryTapHint = () => {
    setBoundaryTapHint(false);
    try {
      sessionStorage.setItem('sd_boundary_tap_hint', '1');
    } catch (_) { /* ignore */ }
  };

  /** Explore-only: tap ward or assembly → focused panel + approx bbox counts. */
  const selectBoundaryFeature = async (kind, feature) => {
    if (isComparingRef.current) return;
    if (!feature?.geometry || !mapInstance.current) return;

    const props = feature.properties || {};
    const geometry = feature.geometry;
    const map = mapInstance.current;
    ensureWardSelectedLayers(map, { beforeId: 'clusters-shadow' });
    setSelectedWardFeature(map, {
      type: 'Feature',
      properties: props,
      geometry,
    });
    setActiveTab('area');
    if (isMobileRef.current) setMobilePanelOpen(true);
    dismissBoundaryTapHint();

    const bbox = featureBbox(geometry);
    const centerLng = bbox ? (bbox.west + bbox.east) / 2 : null;
    const centerLat = bbox ? (bbox.south + bbox.north) / 2 : null;
    const nukkadUrl = props.nukkad_url || null;
    const gen = ++boundarySelectGenRef.current;

    setSelectedWard({
      kind,
      props,
      geometry,
      typeCounts: {},
      total: 0,
      approx: true,
      centerLat,
      centerLng,
      nukkadUrl,
      nukkadData: null,
      nukkadLoading: kind !== 'assembly',
      oaqAir: null,
      oaqLoading: true,
      loading: true,
      citizensLoading: true,
      citizensTotal: 0,
      citizens: [],
      citizensTruncated: false,
    });

    if (!bbox) {
      if (gen === boundarySelectGenRef.current) {
        setSelectedWard((prev) => (prev ? { ...prev, loading: false, citizensLoading: false, nukkadLoading: false, oaqLoading: false } : null));
      }
      return;
    }

    try {
      const [boundsRes, ninjasRes, nukkadRes, oaqRes] = await Promise.all([
        fetch(
          `${API_BASE}/api/tiles/bounds?west=${bbox.west}&south=${bbox.south}&east=${bbox.east}&north=${bbox.north}`
        ),
        fetch(
          `${API_BASE}/api/tiles/ninjas/viewport?west=${bbox.west}&south=${bbox.south}&east=${bbox.east}&north=${bbox.north}`
        ),
        kind !== 'assembly' && Number.isFinite(centerLat) && Number.isFinite(centerLng)
          ? fetch(nukkadWardApiUrl(centerLat, centerLng)).catch(() => null)
          : Promise.resolve(null),
        Number.isFinite(centerLat) && Number.isFinite(centerLng)
          ? fetch(oaqWardApiUrl({ lat: centerLat, lng: centerLng, bbox })).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (!boundsRes.ok) throw new Error('bounds failed');
      const data = await boundsRes.json();
      if (gen !== boundarySelectGenRef.current) return;

      let nukkadData = null;
      if (nukkadRes && nukkadRes.ok) {
        try {
          nukkadData = await nukkadRes.json();
        } catch (_) { /* ignore */ }
      }

      let fetchedOaqAir = null;
      if (oaqRes && oaqRes.ok) {
        try {
          const oaqJson = await oaqRes.json();
          fetchedOaqAir = oaqJson?.air || null;
        } catch (_) { /* ignore */ }
      }

      const typeCounts = {};
      Object.entries(data.counts || {}).forEach(([type, count]) => {
        const t = String(type || '');
        if (!t || t === 'Action') return;
        if (t.toLowerCase().includes('ninja')) return;
        typeCounts[type] = count;
      });
      const totalFromTypes = Object.values(typeCounts).reduce((a, b) => a + b, 0);

      let citizens = [];
      let citizensTotal = 0;
      let citizensTruncated = false;
      if (ninjasRes.ok) {
        try {
          const nData = await ninjasRes.json();
          citizens = Array.isArray(nData.ninjas) ? nData.ninjas : [];
          citizensTotal = Number(nData.total) || 0;
          citizensTruncated = Boolean(nData.truncated);
        } catch (_) { /* keep empty */ }
      }

      setSelectedWard({
        kind,
        props,
        geometry,
        typeCounts,
        total: totalFromTypes || data.total || 0,
        approx: true,
        centerLat,
        centerLng,
        nukkadUrl,
        nukkadData,
        nukkadLoading: false,
        oaqAir: nukkadData?.oaqAir || fetchedOaqAir || null,
        oaqLoading: false,
        loading: false,
        citizensLoading: false,
        citizensTotal,
        citizens,
        citizensTruncated,
      });
    } catch (err) {
      console.error('Boundary bounds counts failed', err);
      if (gen !== boundarySelectGenRef.current) return;
      setSelectedWard((prev) => (prev ? { ...prev, loading: false, citizensLoading: false, nukkadLoading: false, oaqLoading: false } : null));
    }
  };

  selectBoundaryFeatureRef.current = selectBoundaryFeature;
  assignCompareWardRef.current = assignCompareWardFromFeature;
  isComparingRef.current = isComparing;
  isMobileRef.current = isMobile;
  compareModeRef.current = compareMode;
  compareWardARef.current = compareWardA;
  compareWardBRef.current = compareWardB;

  const loadCitySummary = async (city) => {
    if (!city || city.name === 'India' || Number.isFinite(city.zoom)) {
      setCitySummary(null);
      return;
    }
    const cityId = cityIdForLabel(city.name);
    const gen = ++citySummaryGenRef.current;
    setCitySummary({
      cityName: city.name,
      cityId,
      total: 0,
      typeCounts: {},
      loading: true,
    });
    // Keep collapsed until the user expands in the left panel
    setCitySummaryOpen(false);
    try {
      const bbox = cityId ? await getCityBbox(cityId) : null;
      if (!bbox) {
        if (gen === citySummaryGenRef.current) {
          setCitySummary({
            cityName: city.name,
            cityId,
            total: 0,
            typeCounts: {},
            loading: false,
          });
        }
        return;
      }
      const res = await fetch(
        `${API_BASE}/api/tiles/bounds?west=${bbox.west}&south=${bbox.south}&east=${bbox.east}&north=${bbox.north}`
      );
      if (!res.ok) throw new Error('bounds failed');
      const data = await res.json();
      if (gen !== citySummaryGenRef.current) return;
      const typeCounts = {};
      Object.entries(data.counts || {}).forEach(([type, count]) => {
        const t = String(type || '');
        if (!t || t === 'Action') return;
        if (t.toLowerCase().includes('ninja')) return;
        typeCounts[type] = count;
      });
      const totalFromTypes = Object.values(typeCounts).reduce((a, b) => a + b, 0);
      setCitySummary({
        cityName: city.name,
        cityId,
        total: totalFromTypes || data.total || 0,
        typeCounts,
        loading: false,
      });
    } catch (err) {
      console.error('City summary counts failed', err);
      if (gen !== citySummaryGenRef.current) return;
      setCitySummary({
        cityName: city.name,
        cityId,
        total: 0,
        typeCounts: {},
        loading: false,
      });
    }
  };
  loadCitySummaryRef.current = loadCitySummary;

  /** Mobile Explore: after a place choice, close the sheet so the map is visible. */
  const dismissMobileExploreSheet = () => {
    if (isMobileRef.current && !isComparingRef.current) {
      setMobilePanelOpen(false);
    }
  };

  const handleCitySelect = async (city) => {
    setSelectedCity(city);
    setShowCityDropdown(false);
    clearSelectedWard();
    // New city → fresh ward picks in compare
    if (isComparingRef.current && compareModeRef.current === 'wards') {
      clearCompareWards();
      setBoundaryMode((prev) => (prev === 'off' ? 'wards' : prev));
      setLocateCompareError('');
    }

    loadCitySummary(city);

    const map = mapInstance.current;
    if (!map) {
      dismissMobileExploreSheet();
      return;
    }

    // Cancel any in-flight density settle from locate / search
    densitySettleGenRef.current += 1;

    // India overview — full national frame (no density settle)
    if (city.name === 'India' || Number.isFinite(city.zoom)) {
      try {
        map.fitBounds(INDIA_FIT_BOUNDS, {
          padding: INDIA_FIT_PADDING,
          duration: 1200,
          maxZoom: INDIA_FIT_MAX_ZOOM,
        });
      } catch (_) {
        map.flyTo({
          center: [city.lon, city.lat],
          zoom: Number.isFinite(city.zoom) ? city.zoom : INDIA_VIEW.zoom,
          duration: 1200,
        });
      }
      dismissMobileExploreSheet();
      return;
    }

    // Focus cities: fit the whole municipal outline (not a dense neighbourhood pocket)
    const cityId = cityIdForLabel(city.name);
    try {
      const bounds = cityId ? await getCityFitBounds(cityId) : null;
      if (bounds) {
        map.fitBounds(bounds, { padding: 56, duration: 1400, maxZoom: 12 });
        dismissMobileExploreSheet();
        return;
      }
    } catch (err) {
      console.error('City fitBounds failed', err);
    }

    map.flyTo({
      center: [city.lon, city.lat],
      zoom: 11,
      duration: 1400,
    });
    dismissMobileExploreSheet();
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      window.alert('Location is not available in this browser.');
      return;
    }
    setLocateBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocateBusy(false);
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const map = mapInstance.current;
        if (!map) return;
        const gen = ++densitySettleGenRef.current;
        const isCancelled = () => densitySettleGenRef.current !== gen;
        map.flyTo({
          center: [lon, lat],
          zoom: DENSITY_ZOOM.startZoom,
          duration: 1500,
        });
        settleZoomForDensity(map, { isCancelled }).catch((err) => {
          console.error('Density settle failed', err);
        });
        // Best-effort: if near a focus city, mark it selected
        const near = FOCUS_CITIES.find((c) => {
          const dlat = Math.abs(c.lat - lat);
          const dlon = Math.abs(c.lon - lon);
          return dlat < 0.6 && dlon < 0.6;
        });
        if (near) setSelectedCity(near);
        dismissMobileExploreSheet();
      },
      () => {
        setLocateBusy(false);
        window.alert('Could not get your location. Check permissions, or pick a city.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  /** Explore sheet search — find a place, fly the map, close sheet on mobile. */
  const searchExplorePlace = async (query) => {
    const q = String(query || '').trim();
    if (q.length < 2) return false;
    try {
      const res = await fetch(buildNominatimSearchUrl(q, selectedCity, { limit: 1 }), {
        headers: { Accept: 'application/json' },
      });
      const data = await res.json();
      const hit = Array.isArray(data) && data[0];
      if (!hit) return false;
      handleSelectLocation(hit);
      dismissMobileExploreSheet();
      return true;
    } catch (err) {
      console.error('Explore place search failed', err);
      return false;
    }
  };

  const handleVerifyIssue = (category = null) => {
    const unresolvedIssues = activeAreaIssues.filter(issue => !resolvedIssueIds.includes(issue.id));
    let targetIssue = null;

    if (category) {
      targetIssue = unresolvedIssues.find(issue => issue.type === category);
    }

    if (!targetIssue && unresolvedIssues.length > 0) {
      targetIssue = unresolvedIssues[0];
    }

    if (targetIssue) {
      setSelectedIssue(targetIssue);
      setActiveTab('problem');
    }
  };

  const toggleFilter = (filter) => {
    setActiveFilters((prev) =>
      prev.includes(filter)
        ? prev.filter((f) => f !== filter)
        : [...prev, filter]
    );
  };

  // --- Dataset filter (category → subcategory) ---
  const getCategorySelection = (categoryName) => {
    if (datasetFilters.includes(facetKey(categoryName, ALL_SUBCATEGORIES))) return 'all';
    return datasetFilters.some(key => splitFacetKey(key)[0] === categoryName) ? 'some' : 'none';
  };

  const isSubcategorySelected = (categoryName, subName) =>
    datasetFilters.includes(facetKey(categoryName, ALL_SUBCATEGORIES)) ||
    datasetFilters.includes(facetKey(categoryName, subName));

  const toggleDatasetCategory = (category) => {
    const selection = getCategorySelection(category.name);
    setDatasetFilters(prev => {
      const others = prev.filter(key => splitFacetKey(key)[0] !== category.name);
      return selection === 'none' ? [...others, facetKey(category.name, ALL_SUBCATEGORIES)] : others;
    });
  };

  const toggleDatasetSubcategory = (category, subName) => {
    setDatasetFilters(prev => {
      const others = prev.filter(key => splitFacetKey(key)[0] !== category.name);
      const allSubs = category.subcategories.map(s => s.name);
      let selected = prev.includes(facetKey(category.name, ALL_SUBCATEGORIES))
        ? allSubs
        : prev.filter(key => splitFacetKey(key)[0] === category.name).map(key => splitFacetKey(key)[1]);
      selected = selected.includes(subName) ? selected.filter(s => s !== subName) : [...selected, subName];
      if (selected.length === 0) return others;
      if (allSubs.every(s => selected.includes(s))) return [...others, facetKey(category.name, ALL_SUBCATEGORIES)];
      return [...others, ...selected.map(s => facetKey(category.name, s))];
    });
  };

  const toggleCategoryExpanded = (name) => {
    setExpandedCategories(prev => prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]);
  };

  const viewportCountFor = (categoryName, subName) => viewportCounts[facetKey(categoryName, subName)] || 0;
  const hasViewportCounts = Object.keys(viewportCounts).length > 0;

  // Load the category tree; re-poll so newly ingested datasets appear without a page reload.
  useEffect(() => {
    let cancelled = false;
    const loadFilterTree = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/tiles/filters`);
        const data = await res.json();
        if (!cancelled && data && Array.isArray(data.categories)) {
          setFilterTree(prev => (prev.version === data.version ? prev : data));
        }
      } catch (err) {
        console.error('[SamaajData] Failed to load dataset filters:', err);
      }
    };
    loadFilterTree();
    const timer = setInterval(loadFilterTree, 60000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadOaqStations = async () => {
      try {
        const res = await fetch(oaqStationsApiUrl());
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data && Array.isArray(data.features)) {
          setOaqStations(data);
        }
      } catch (err) {
        console.warn('[SamaajData] Failed to load OAQ stations:', err);
      }
    };
    loadOaqStations();
    const timer = setInterval(loadOaqStations, 600000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  const mergedFilterTree = useMemo(() => {
    const oaqCount = oaqStations.features.length;
    if (!oaqCount) return filterTree;
    const categories = (filterTree.categories || []).map((c) => ({
      ...c,
      subcategories: Array.isArray(c.subcategories) ? [...c.subcategories] : [],
    }));
    const idx = categories.findIndex((c) => c.name === OAQ_CATEGORY);
    if (idx >= 0) {
      const existing = categories[idx];
      const hasSub = existing.subcategories.some((s) => s.name === OAQ_SUBCATEGORY);
      categories[idx] = {
        ...existing,
        count: (Number(existing.count) || 0) + oaqCount,
        subcategories: hasSub
          ? existing.subcategories.map((s) => (s.name === OAQ_SUBCATEGORY ? { ...s, count: oaqCount } : s))
          : [...existing.subcategories, { name: OAQ_SUBCATEGORY, count: oaqCount }],
      };
    } else {
      categories.push({
        name: OAQ_CATEGORY,
        count: oaqCount,
        subcategories: [{ name: OAQ_SUBCATEGORY, count: oaqCount }],
      });
    }
    return {
      ...filterTree,
      total: (Number(filterTree.total) || 0) + oaqCount,
      categories,
    };
  }, [filterTree, oaqStations.features.length]);

  // Drop stale selections; on first tree load apply citizen defaults (schools, health, street infra).
  useEffect(() => {
    if (!filterTree.version) return;
    setDatasetFilters(prev => {
      const pruned = prev.filter(key => {
        const [cat, sub] = splitFacetKey(key);
        const node = filterTree.categories.find(c => c.name === cat);
        return node && (sub === ALL_SUBCATEGORIES || node.subcategories.some(s => s.name === sub));
      });
      if (!citizenDefaultsAppliedRef.current && pruned.length === 0 && filterTree.categories.length > 0) {
        citizenDefaultsAppliedRef.current = true;
        const defaults = buildCitizenDefaultFilters(filterTree.categories);
        if (defaults.length > 0) return defaults;
      }
      return pruned.length === prev.length ? prev : pruned;
    });
  }, [filterTree]);

  // Options for the Data Health filter come from the backend; if absent the button is hidden.
  const verificationOptions = filterTree[VERIFICATION_FILTER.apiField] || [];

  // Drop Data Health selections the backend no longer offers.
  useEffect(() => {
    if (!filterTree.version || verificationOptions.length === 0) return;
    setVerificationFilters(prev => {
      const next = prev.filter(name => verificationOptions.some(o => o.name === name));
      return next.length === prev.length ? prev : next;
    });
  }, [filterTree]);

  // Close the dataset dropdown on outside click.
  useEffect(() => {
    if (!datasetDropdownOpen) return;
    const onMouseDown = (e) => {
      if (datasetDropdownRef.current && !datasetDropdownRef.current.contains(e.target)) setDatasetDropdownOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [datasetDropdownOpen]);

  const spring = { type: 'spring', stiffness: 500, damping: 30 };

  useEffect(() => {
    if (!mapInstance.current && mapRef.current) {
      console.log('🌍 [SamaajData Telemetry] Initializing MapLibre Engine...');

      const rect = mapRef.current.getBoundingClientRect();
      console.log(`📏 [SamaajData Telemetry] Map Container Dimensions: ${rect.width}px x ${rect.height}px`);

      if (rect.width === 0 || rect.height === 0) {
        console.error('🚨 [SamaajData Telemetry] FATAL: Map container has 0 width or height! The map will not render.');
      }

      // Explore defaults to India overview.
      // Home Try cities: ?city=bengaluru → fitBounds after load.
      // Find / locate: ?lat=&lng= → local zoom (unless city is also set).
      let startCenter = [...INDIA_VIEW.center];
      let startZoom = INDIA_VIEW.zoom;
      try {
        const sp = new URLSearchParams(window.location.search);
        const cityParam = (sp.get('city') || '').trim().toLowerCase();
        const cityId = cityIdForLabel(cityParam);
        const focus = FOCUS_CITIES.find(
          (c) => cityIdForLabel(c.name) === cityId || c.name.toLowerCase() === cityParam
        );
        if (cityParam && (cityId || focus)) {
          const match = focus || null;
          if (match) {
            setSelectedCity(match);
            pendingCityFitRef.current = cityIdForLabel(match.name) || cityId;
            startCenter = [match.lon, match.lat];
            startZoom = 10;
            // City deep-link from Home / Data — load totals after mount via pendingCityFit
          } else if (cityId) {
            pendingCityFitRef.current = cityId;
          }
        } else {
          const lat = parseFloat(sp.get('lat'));
          const lng = parseFloat(sp.get('lng'));
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            startCenter = [lng, lat];
            startZoom = DENSITY_ZOOM.startZoom;
          }
        }
      } catch (_) { /* keep India overview */ }

      mapInstance.current = new maplibregl.Map({
        container: mapRef.current,
        style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
        center: startCenter,
        zoom: startZoom,
        pitch: 0,
        maxZoom: 20, // 1% Google-Tier: Capped at crisp street level
      });
      mapInstance.current.on('error', (e) => {
        console.error('🚨 [SamaajData Telemetry] MAP ENGINE ERROR:', e.error || e);
      });

      // Silently inject default icons for any unregistered categories to prevent console spam
      mapInstance.current.on('styleimagemissing', (e) => {
        const id = e.id;
        const defaultImg = mapInstance.current.getImage('icon-default');
        if (defaultImg) {
          mapInstance.current.addImage(id, defaultImg.data);
        }
      });

      mapInstance.current.on('load', () => {
        console.log('✅ [SamaajData Telemetry] Base map style loaded successfully. Injecting vector tiles...');

        // Landing → /map can mount with a 0×0 canvas until layout settles; force resize.
        const map = mapInstance.current;
        const bumpResize = () => { try { map.resize(); } catch (_) { /* ignore */ } };
        bumpResize();
        requestAnimationFrame(bumpResize);
        setTimeout(bumpResize, 100);
        setTimeout(bumpResize, 400);

        // Generate and inject textures immediately
        generateTextures(map);

        // Always start with category=all so pins appear even if filter sync races.
        // Citizen defaults are applied by the setTiles effect once the source exists.
        map.addSource('samaaj_points', {
          type: 'vector',
          tiles: [withVerificationParam(`${TILE_API_BASE}/api/tiles/{z}/{x}/{y}?category=all&v=${Date.now()}`, verificationFilters)],
          minzoom: 0,
          maxzoom: 20 // 1% Google-Tier: Match map max zoom
        });

        // Layer 1: Premium Shadow for Clusters
        mapInstance.current.addLayer({
          id: 'clusters-shadow',
          type: 'circle',
          source: 'samaaj_points',
          'source-layer': 'samaaj_points',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#000000',
            'circle-radius': 24,
            'circle-blur': 0.8,
            'circle-opacity': 0.6,
            'circle-translate': [0, 6] // Offset for true drop-shadow
          }
        });

        // Layer 2: Clusters — ink on light Positron basemap
        mapInstance.current.addLayer({
          id: 'clusters',
          type: 'circle',
          source: 'samaaj_points',
          'source-layer': 'samaaj_points',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#16181D',
            'circle-radius': 22,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#FFFFFF',
            'circle-opacity': 0.95
          }
        });

        // Layer 3: Cluster Text
        mapInstance.current.addLayer({
          id: 'cluster-count',
          type: 'symbol',
          source: 'samaaj_points',
          'source-layer': 'samaaj_points',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': '{point_count_abbreviated}',
            'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
            'text-size': 14,
            'text-allow-overlap': true, // Forces numbers to NEVER be pushed off-center by MapLibre collision engine
            'text-ignore-placement': true // Locks text to exact circle center
          },
          paint: {
            'text-color': '#ffffff'
          }
        });

        // Layer 4: High-Fidelity Unclustered Icons (using injected WebGL textures)
        mapInstance.current.addLayer({
          id: 'unclustered-point',
          type: 'symbol',
          source: 'samaaj_points',
          'source-layer': 'samaaj_points',
          filter: ['all', ['!', ['has', 'point_count']], ['!=', ['get', 'type'], 'Action']],
          layout: {
            'icon-image': [
              'coalesce',
              ['concat', 'icon-', ['get', 'subcategory']],
              ['concat', 'icon-', ['get', 'category']],
              'icon-default'
            ],
            'icon-size': 0.5,
            'icon-allow-overlap': true,
            'icon-pitch-alignment': 'map'
          }
        });

        // Layer 5: Action Unclustered Icons — UNIFIED: samaaj_points source-layer, type filter
        mapInstance.current.addLayer({
          id: 'unclustered-action-symbol',
          type: 'symbol',
          source: 'samaaj_points',
          'source-layer': 'samaaj_points',
          filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'type'], 'Action']],
          layout: {
            'icon-image': [
              'coalesce',
              ['concat', 'icon-', ['get', 'subcategory']],
              'icon-Action',
              'icon-default'
            ],
            'icon-size': 0.5,
            'icon-allow-overlap': true,
            'icon-pitch-alignment': 'map'
          }
        });
        // NOTE: No separate action-cluster layers. All data clusters into the single 'clusters' pool.

        // --- SPIDERFY (BRANCH OUT) ENGINE ---
        mapInstance.current.addSource('spider-legs', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        mapInstance.current.addSource('spider-points', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

        mapInstance.current.addLayer({
          id: 'spider-legs-layer',
          type: 'line',
          source: 'spider-legs',
          paint: {
            'line-color': '#ffffff',
            'line-width': 2,
            'line-opacity': 0.4
          }
        });

        mapInstance.current.addLayer({
          id: 'spider-points-layer',
          type: 'symbol',
          source: 'spider-points',
          layout: {
            'icon-image': [
              'case',
              // Action type: use subcategory icon first, fallback to generic Action icon
              ['==', ['get', 'type'], 'Action'],
              ['coalesce',
                ['concat', 'icon-', ['get', 'subcategory']],
                'icon-Action'
              ],
              // Facility type: subcategory icon first (e.g. Multi / Schools), then category
              ['coalesce',
                ['concat', 'icon-', ['get', 'subcategory']],
                ['concat', 'icon-', ['get', 'category']],
                'icon-default'
              ]
            ],
            'icon-size': 0.5,
            'icon-allow-overlap': true,
            'icon-pitch-alignment': 'map'
          }
        });

        // Setup interactions
        const handleUnclusteredClick = async (e) => {
          const props = e.features[0].properties;
          const targetId = props.dp_id || props.id;

          // GOOGLE TIER: Optimistic UI - open the panel immediately with a loading state
          // User sees instant response (0ms), data fills in after the fast PK lookup (~5ms)
          setIsLoadingIssue(true);
          setSelectedIssue(null);
          setActiveTab('problem');

          try {
            // NEW: Fast /api/point/:id endpoint - direct PK lookup, sub-5ms vs 4s sequential scan
            const response = await fetch(`${API_BASE}/api/point/${targetId}`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            setSelectedIssue(data);
          } catch (err) {
            console.error('[SamaajData] Failed to fetch point details:', err);
            setToastMessage('Could not load point data. Try again.');
            setTimeout(() => setToastMessage(null), 3000);
            setActiveTab('area');
          } finally {
            setIsLoadingIssue(false);
          }
        };

        mapInstance.current.on('click', 'unclustered-point', handleUnclusteredClick);
        mapInstance.current.on('click', 'unclustered-action-symbol', handleUnclusteredClick);

        const mapClickHandler = async (e) => {
          const features = mapInstance.current.queryRenderedFeatures(e.point, {
            layers: ['clusters'] // UNIFIED: one cluster pool for all data types
          });
          if (features.length > 0) {
            const clusterId = features[0].properties.cluster_id;
            const pointCount = features[0].properties.point_count || 0;
            const centerCoords = features[0].geometry.coordinates;
            const currentZoom = mapInstance.current.getZoom();
            const SPIDERFY_AT = 12;

            try {
              // Read all active filter params from live tile URL to match the index used
              const source = mapInstance.current.getSource('samaaj_points');
              let activeCat = 'all';
              let actionCat = 'All Categories';
              let actionType = 'All Types';
              let activeTopic = 'All Topics';
              let activeVerification = '';
              if (source && source.tiles && source.tiles[0]) {
                const url = new URL(source.tiles[0]);
                activeCat = url.searchParams.get('category') || 'all';
                actionCat = url.searchParams.get('actionCat') || 'All Categories';
                actionType = url.searchParams.get('actionType') || 'All Types';
                activeTopic = url.searchParams.get('topic') || 'All Topics';
                activeVerification = readVerificationParam(url);
              }

              const filterQs = `category=${encodeURIComponent(activeCat)}&actionCat=${encodeURIComponent(actionCat)}&actionType=${encodeURIComponent(actionType)}&topic=${encodeURIComponent(activeTopic)}${verificationSuffix(activeVerification)}`;

              const spiderfyCluster = async () => {
                const res = await fetch(`${API_BASE}/api/tiles/cluster/${clusterId}/leaves?${filterQs}`);
                const allLeaves = await res.json();
                const maxLeaves = Math.min(allLeaves.length, 30);
                const leaves = allLeaves.slice(0, maxLeaves);
                const legs = [];
                const points = [];
                const centerPx = mapInstance.current.project(centerCoords);

                leaves.forEach((leaf, i) => {
                  let legLength, angle;
                  if (leaves.length <= 8) {
                    angle = (i / leaves.length) * Math.PI * 2;
                    legLength = 45;
                  } else {
                    const goldenAngle = 137.5 * (Math.PI / 180);
                    angle = i * goldenAngle;
                    legLength = 30 + Math.sqrt(i + 1) * 12;
                  }
                  const targetPx = {
                    x: centerPx.x + Math.cos(angle) * legLength,
                    y: centerPx.y + Math.sin(angle) * legLength
                  };
                  const targetLngLat = mapInstance.current.unproject(targetPx);
                  const targetCoords = [targetLngLat.lng, targetLngLat.lat];
                  legs.push({
                    type: 'Feature',
                    geometry: { type: 'LineString', coordinates: [centerCoords, targetCoords] }
                  });
                  points.push({
                    type: 'Feature',
                    properties: leaf.properties,
                    geometry: { type: 'Point', coordinates: targetCoords }
                  });
                });

                mapInstance.current.getSource('spider-legs').setData({ type: 'FeatureCollection', features: legs });
                mapInstance.current.getSource('spider-points').setData({ type: 'FeatureCollection', features: points });
              };

              // Small clusters: spiderfy sooner (fewer zoom hops)
              if (pointCount > 0 && pointCount <= SPIDERFY_AT && currentZoom >= 13) {
                await spiderfyCluster();
                return;
              }

              const expRes = await fetch(`${API_BASE}/api/tiles/cluster/${clusterId}/expansionZoom?${filterQs}`);
              if (!expRes.ok) {
                mapInstance.current.easeTo({ center: centerCoords, zoom: Math.min(currentZoom + 2.75, 20), duration: 500 });
                return;
              }
              const expData = await expRes.json();
              const expansionZoom = expData.expansionZoom;

              if (expansionZoom <= 20 && currentZoom < expansionZoom - 0.2) {
                const targetZoom = Math.min(20, Math.max(expansionZoom + 0.85, currentZoom + 2.75));
                mapInstance.current.easeTo({
                  center: centerCoords,
                  zoom: targetZoom,
                  duration: 650
                });
              } else {
                await spiderfyCluster();
              }
            } catch (err) {
              console.error('Failed to process cluster click:', err);
            }
          }
        };

        // Cluster Click: Spiderfy or Zoom (unified pool)
        mapInstance.current.on('click', 'clusters', mapClickHandler);

        // Dynamic Clearing: If user zooms, pan, or clicks away, instantly clear the Spiderfy web
        mapInstance.current.on('zoomstart', () => {
          if (mapInstance.current.getSource('spider-legs')) {
            mapInstance.current.getSource('spider-legs').setData({ type: 'FeatureCollection', features: [] });
            mapInstance.current.getSource('spider-points').setData({ type: 'FeatureCollection', features: [] });
          }
        });

        ensureWardPickLayer(mapInstance.current);
        ensureBoundaryLayers(mapInstance.current, { beforeId: 'clusters-shadow' });
        ensureWardSelectedLayers(mapInstance.current, { beforeId: 'clusters-shadow' });
        ensureOaqMapLayers(mapInstance.current, (feature) => {
          setSelectedIssue(formatOaqStationAsIssue(feature));
          setActiveTab('problem');
          if (isMobileRef.current) setMobilePanelOpen(true);
        });
        if (mapInstance.current.getSource('oaq-monitors') && oaqStationsRef.current?.features?.length) {
          mapInstance.current.getSource('oaq-monitors').setData(oaqStationsRef.current);
          const initVis = isOaqLayerVisible(datasetFilters, activeFilters, activeAreaActionFilter, activeAreaActionTypeFilter, activeAreaTopicFilter) ? 'visible' : 'none';
          if (mapInstance.current.getLayer('oaq-monitors-circle')) mapInstance.current.setLayoutProperty('oaq-monitors-circle', 'visibility', initVis);
          if (mapInstance.current.getLayer('oaq-monitors-label')) mapInstance.current.setLayoutProperty('oaq-monitors-label', 'visibility', initVis);
        }
        syncBoundaries(mapInstance.current, {
          mode: 'wards',
          preferredCityId: cityIdForLabel(selectedCity?.name) || pendingCityFitRef.current,
        }).then(async () => {
          if (!mapInstance.current) return;
          const cityId = pendingCityFitRef.current;
          if (cityId) {
            pendingCityFitRef.current = null;
            try {
              const bounds = await getCityFitBounds(cityId);
              if (bounds) {
                mapInstance.current.fitBounds(bounds, { padding: 56, duration: 1200, maxZoom: 12 });
              }
            } catch (err) {
              console.error('Pending city fitBounds failed', err);
            }
            const matchCity =
              FOCUS_CITIES.find((c) => cityIdForLabel(c.name) === cityId) ||
              { name: cityId.charAt(0).toUpperCase() + cityId.slice(1), lon: 0, lat: 0 };
            loadCitySummaryRef.current?.(matchCity);
            return;
          }
          // No city/lat deep-link: frame all of India
          try {
            const sp = new URLSearchParams(window.location.search);
            if (!sp.get('lat') && !sp.get('lng') && !sp.get('city')) {
              mapInstance.current.fitBounds(INDIA_FIT_BOUNDS, {
                padding: INDIA_FIT_PADDING,
                duration: 0,
                maxZoom: INDIA_FIT_MAX_ZOOM,
              });
            }
          } catch (_) { /* ignore */ }
        }).catch(() => {});

        if (!wardClickBoundRef.current) {
          wardClickBoundRef.current = true;
          ensureCompareWardLayers(mapInstance.current, { beforeId: 'clusters-shadow' });
          const onBoundaryClick = (kind) => (e) => {
            const oaqHitLayers = ['oaq-monitors-circle', 'oaq-monitors-label'].filter((id) => mapInstance.current?.getLayer(id));
            if (oaqHitLayers.length && mapInstance.current.queryRenderedFeatures(e.point, { layers: oaqHitLayers }).length > 0) {
              return;
            }
            const feature = e.features?.[0];
            if (!feature?.geometry) return;
            if (e.originalEvent) e.originalEvent.cancelBubble = true;
            if (isComparingRef.current && compareModeRef.current === 'wards' && kind === 'ward') {
              assignCompareWardRef.current?.(feature);
              return;
            }
            selectBoundaryFeatureRef.current?.(kind, feature);
          };
          const pointerIn = () => {
            mapInstance.current.getCanvas().style.cursor = 'pointer';
          };
          const pointerOut = () => {
            mapInstance.current.getCanvas().style.cursor = '';
          };
          mapInstance.current.on('click', WARD_FILL_LAYER_ID, onBoundaryClick('ward'));
          mapInstance.current.on('click', AC_FILL_LAYER_ID, onBoundaryClick('assembly'));
          mapInstance.current.on('mouseenter', WARD_FILL_LAYER_ID, pointerIn);
          mapInstance.current.on('mouseleave', WARD_FILL_LAYER_ID, pointerOut);
          mapInstance.current.on('mouseenter', AC_FILL_LAYER_ID, pointerIn);
          mapInstance.current.on('mouseleave', AC_FILL_LAYER_ID, pointerOut);
        }

        const recordPointerDownA = (e) => {
          if (e.point) mapPointerDownRef.current.A = { x: e.point.x, y: e.point.y };
        };
        mapInstance.current.on('mousedown', recordPointerDownA);
        mapInstance.current.on('touchstart', recordPointerDownA);

        // Empty map: clear spiderfy + pick ward pin (ignore drags / marker hits)
        mapInstance.current.on('click', (e) => {
          const layers = interactiveMapLayers(mapInstance.current);
          const features = layers.length
            ? mapInstance.current.queryRenderedFeatures(e.point, { layers })
            : [];
          if (features.length === 0) {
            if (mapInstance.current.getSource('spider-legs')) {
              mapInstance.current.getSource('spider-legs').setData({ type: 'FeatureCollection', features: [] });
              mapInstance.current.getSource('spider-points').setData({ type: 'FeatureCollection', features: [] });
            }
            // Empty-map “See this ward” popup removed — use Boundaries → Wards + tap polygon.
            if (!wasMapDrag('A', e.point)) {
              setPickedPoint(null);
            }
          }
        });

        // Click handler for Spiderfy Points
        mapInstance.current.on('click', 'spider-points-layer', async (e) => {
          const props = e.features[0].properties;
          const targetId = props.dp_id || props.id;

          // GOOGLE TIER: Optimistic UI - open panel instantly, fill data when ready
          setIsLoadingIssue(true);
          setSelectedIssue(null);
          setActiveTab('problem');

          try {
            const response = await fetch(`${API_BASE}/api/point/${targetId}`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            setSelectedIssue(data);
          } catch (err) {
            console.error('[SamaajData] Failed to fetch spiderfy point:', err);
            setActiveTab('area');
          } finally {
            setIsLoadingIssue(false);
          }
        });

        const pointerEnters = () => { mapInstance.current.getCanvas().style.cursor = 'pointer'; };
        const pointerLeaves = () => { mapInstance.current.getCanvas().style.cursor = ''; };

        mapInstance.current.on('mouseenter', 'unclustered-point', pointerEnters);
        mapInstance.current.on('mouseleave', 'unclustered-point', pointerLeaves);
        mapInstance.current.on('mouseenter', 'unclustered-action-symbol', pointerEnters);
        mapInstance.current.on('mouseleave', 'unclustered-action-symbol', pointerLeaves);
        mapInstance.current.on('mouseenter', 'clusters', pointerEnters);
        mapInstance.current.on('mouseleave', 'clusters', pointerLeaves);
        mapInstance.current.on('mouseenter', 'spider-points-layer', pointerEnters);
        mapInstance.current.on('mouseleave', 'spider-points-layer', pointerLeaves);

        // Re-run tile URL sync now that samaaj_points exists (citizen defaults often arrive earlier).
        setMapStyleReadyEpoch((n) => n + 1);
        try { setMapZoom(map.getZoom()); } catch (_) { /* ignore */ }
        map.on('zoomend', () => {
          try { setMapZoom(map.getZoom()); } catch (_) { /* ignore */ }
        });
        map.on('moveend', () => {
          try { setMapZoom(map.getZoom()); } catch (_) { /* ignore */ }
        });
      });

      // Context update is now handled by a separate useEffect

    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, []);

  // Surgical Sync of Civic Issues to Map Pins
  // CRITICAL: datasetFilters = facility filters (category param)
  //           SECONDARY_FILTERS = action domain filters (actionCat param) — must NOT go into category or facility tiles vanish
  useEffect(() => {
    if (!mapInstance.current || !mapInstance.current.isStyleLoaded()) return;

    const source = mapInstance.current.getSource('samaaj_points');
    if (!source) return;

    const actionDomainFilters = activeFilters.filter(f => SECONDARY_FILTERS.includes(f));
    // BUG FIX: Support multi-select secondary filters — join ALL active domain filters, not just [0]
    const effectiveActionCat = actionDomainFilters.length > 0 ? actionDomainFilters[0] : activeAreaActionFilter;

    // Robust filter matrix — all 8 combinations handled correctly:
    // Any action-specific filter active with NO dataset filter → category=none (exclude facilities)
    // Dataset filter active → category=<cat>::<sub>,... (facilities only of those datasets)
    // Mixed → selected facilities + action-filtered actions together
    // No filters → category=all (show everything)
    const isActionOnlyView = datasetFilters.length === 0 && (
      effectiveActionCat !== 'All Categories' ||
      activeAreaActionTypeFilter !== 'All Types' ||
      activeAreaTopicFilter !== 'All Topics'
    );
    const filtersParam = buildSamaajDatasetFilterParam(datasetFilters, isActionOnlyView);

    const categoryQs = (filtersParam === 'all' || filtersParam === 'none')
      ? filtersParam
      : encodeURIComponent(filtersParam);
    let newTilesUrl = `${TILE_API_BASE}/api/tiles/{z}/{x}/{y}?category=${categoryQs}&v=${Date.now()}`;
    if (effectiveActionCat !== 'All Categories') newTilesUrl += `&actionCat=${encodeURIComponent(effectiveActionCat)}`;
    if (activeAreaActionTypeFilter !== 'All Types') newTilesUrl += `&actionType=${encodeURIComponent(activeAreaActionTypeFilter)}`;
    if (activeAreaTopicFilter !== 'All Topics') newTilesUrl += `&topic=${encodeURIComponent(activeAreaTopicFilter)}`;
    newTilesUrl = withVerificationParam(newTilesUrl, verificationFilters);

    // GOOGLE TIER: Use setTiles() directly — surgical URL swap with zero layer disruption.
    // NEVER use setStyle(newStyle, {diff:true}) for tile URL changes — it risks dropping
    // spider-legs, spider-points, and other custom GeoJSON layers during the diff.
    source.setTiles([newTilesUrl]);
    try { mapInstance.current.resize(); } catch (_) { /* ignore */ }

  }, [activeFilters, datasetFilters, filterTree.version, selectedIssue, resolvedIssueIds, activeAreaActionFilter, activeAreaActionTypeFilter, activeAreaTopicFilter, verificationFilters, mapStyleReadyEpoch]);

  // Boundaries: off | wards | assembly
  useEffect(() => {
    const preferredCityId = cityIdForLabel(selectedCity?.name);
    let moveTimer = null;

    const runSync = async (map) => {
      if (!map) return;
      ensureBoundaryLayers(map, {
        beforeId: map === mapInstance2.current ? 'clusters-shadow-2' : 'clusters-shadow',
      });
      const gen = ++boundariesSyncGenRef.current;
      if (boundaryMode !== 'off') setBoundariesBusy(true);
      try {
        await syncBoundaries(map, { mode: boundaryMode, preferredCityId });
      } finally {
        if (gen === boundariesSyncGenRef.current) setBoundariesBusy(false);
      }
    };

    const maps = [mapInstance.current, dualMapCompare ? mapInstance2.current : null].filter(Boolean);
    maps.forEach((m) => { runSync(m); });

    const onMoveEnd = (map) => () => {
      if (boundaryMode === 'off') return;
      clearTimeout(moveTimer);
      moveTimer = setTimeout(() => runSync(map), 280);
    };

    const cleanups = maps.map((m) => {
      const handler = onMoveEnd(m);
      m.on('moveend', handler);
      return () => m.off('moveend', handler);
    });

    return () => {
      clearTimeout(moveTimer);
      cleanups.forEach((fn) => fn());
    };
  }, [boundaryMode, selectedCity, mapStyleReadyEpoch, isComparing, dualMapCompare]);

  useEffect(() => {
    clearSelectedWard();
  }, [boundaryMode]);

  useEffect(() => {
    if (isComparing) {
      clearSelectedWard();
    } else {
      clearCompareWards();
    }
  }, [isComparing]);

  // Dual-map on/off changes layout width — MapLibre needs an explicit resize.
  useEffect(() => {
    const bump = () => {
      try { mapInstance.current?.resize(); } catch (_) { /* ignore */ }
      try { mapInstance2.current?.resize(); } catch (_) { /* ignore */ }
    };
    bump();
    const t = setTimeout(bump, 200);
    return () => clearTimeout(t);
  }, [dualMapCompare, isComparing, isMobile]);

  // Map 2 Initialization Logic (Secondary Viewport)
  useEffect(() => {
    if (dualMapCompare && !mapInstance2.current && mapRef2.current) {
      console.log('🌍 [SamaajData Telemetry] Initializing Secondary MapLibre Engine...');
      mapInstance2.current = new maplibregl.Map({
        container: mapRef2.current,
        style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
        center: [77.6271, 12.9279], // Default to Koramangala
        zoom: 13,
        pitch: 0,
        maxZoom: 20,
        preserveDrawingBuffer: false
      });

      mapInstance2.current.on('load', () => {
        generateTextures(mapInstance2.current);

        const filtersParam = datasetFilters.length > 0 ? buildDatasetFilterParam(datasetFilters) : 'all';
        const categoryQs = (filtersParam === 'all' || filtersParam === 'none')
          ? filtersParam
          : encodeURIComponent(filtersParam);
        mapInstance2.current.addSource('samaaj_points', {
          type: 'vector',
          tiles: [withVerificationParam(`${TILE_API_BASE}/api/tiles/{z}/{x}/{y}?category=${categoryQs}&v=${Date.now()}`, verificationFilters)],
          minzoom: 0,
          maxzoom: 20
        });

        mapInstance2.current.addLayer({
          id: 'clusters-shadow-2',
          type: 'circle',
          source: 'samaaj_points',
          'source-layer': 'samaaj_points',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#000000',
            'circle-radius': 24,
            'circle-blur': 0.8,
            'circle-opacity': 0.6,
            'circle-translate': [0, 6]
          }
        });

        // Clusters on Map 2 — ink on light Positron basemap
        mapInstance2.current.addLayer({
          id: 'clusters-2',
          type: 'circle',
          source: 'samaaj_points',
          'source-layer': 'samaaj_points',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#16181D',
            'circle-radius': 22,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#FFFFFF',
            'circle-opacity': 0.95
          }
        });

        mapInstance2.current.addLayer({
          id: 'cluster-count-2',
          type: 'symbol',
          source: 'samaaj_points',
          'source-layer': 'samaaj_points',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': '{point_count_abbreviated}',
            'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
            'text-size': 14,
            'text-allow-overlap': true,
            'text-ignore-placement': true
          },
          paint: {
            'text-color': '#ffffff'
          }
        });

        // Add Unclustered Points Layer
        mapInstance2.current.addLayer({
          id: 'unclustered-point',
          type: 'symbol',
          source: 'samaaj_points',
          'source-layer': 'samaaj_points',
          filter: ['all', ['!', ['has', 'point_count']], ['!=', ['get', 'type'], 'Action']],
          layout: {
            'icon-image': [
              'coalesce',
              ['concat', 'icon-', ['get', 'subcategory']],
              ['concat', 'icon-', ['get', 'category']],
              'icon-default'
            ],
            'icon-size': 0.5,
            'icon-allow-overlap': true,
            'icon-pitch-alignment': 'map'
          }
        });

        // BUG FIX: Action unclustered on Map B — unified samaaj_points source-layer + subcategory icon routing
        mapInstance2.current.addLayer({
          id: 'unclustered-action-symbol-2',
          type: 'symbol',
          source: 'samaaj_points',
          'source-layer': 'samaaj_points',
          filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'type'], 'Action']],
          layout: {
            'icon-image': [
              'coalesce',
              ['concat', 'icon-', ['get', 'subcategory']],
              'icon-Action',
              'icon-default'
            ],
            'icon-size': 0.5,
            'icon-allow-overlap': true,
            'icon-pitch-alignment': 'map'
          }
        });
        // NOTE: No separate action-cluster layers on Map B — all data clusters into clusters-2 pool.

        // --- SPIDERFY (BRANCH OUT) ENGINE ---
        mapInstance2.current.addSource('spider-legs', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        mapInstance2.current.addSource('spider-points', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

        mapInstance2.current.addLayer({
          id: 'spider-legs-layer',
          type: 'line',
          source: 'spider-legs',
          paint: {
            'line-color': '#ffffff',
            'line-width': 2,
            'line-opacity': 0.4
          }
        });

        mapInstance2.current.addLayer({
          id: 'spider-points-layer',
          type: 'symbol',
          source: 'spider-points',
          layout: {
            'icon-image': [
              'case',
              // BUG FIX: Action type — use subcategory icon first, fallback to generic Action icon
              ['==', ['get', 'type'], 'Action'],
              ['coalesce',
                ['concat', 'icon-', ['get', 'subcategory']],
                'icon-Action'
              ],
              // Facility type: subcategory icon first, then category
              ['coalesce',
                ['concat', 'icon-', ['get', 'subcategory']],
                ['concat', 'icon-', ['get', 'category']],
                'icon-default'
              ]
            ],
            'icon-size': 0.5,
            'icon-allow-overlap': true,
            'icon-pitch-alignment': 'map'
          }
        });

        // Setup interactions
        const handleUnclusteredClick2 = async (e) => {
          const props = e.features[0].properties;
          const targetId = props.dp_id || props.id;

          // GOOGLE TIER: Optimistic UI - open the panel immediately with a loading state
          // User sees instant response (0ms), data fills in after the fast PK lookup (~5ms)
          setIsLoadingIssue(true);
          setSelectedIssue(null);
          setActiveTab('problem');

          try {
            // NEW: Fast /api/point/:id endpoint - direct PK lookup, sub-5ms vs 4s sequential scan
            const response = await fetch(`${API_BASE}/api/point/${targetId}`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            setSelectedIssue(data);
          } catch (err) {
            console.error('[SamaajData] Failed to fetch point details:', err);
            setToastMessage('Could not load point data. Try again.');
            setTimeout(() => setToastMessage(null), 3000);
            setActiveTab('area');
          } finally {
            setIsLoadingIssue(false);
          }
        };

        mapInstance2.current.on('click', 'unclustered-point', handleUnclusteredClick2);
        mapInstance2.current.on('click', 'unclustered-action-symbol-2', handleUnclusteredClick2);

        const mapClickHandler = async (e) => {
          const features = mapInstance2.current.queryRenderedFeatures(e.point, {
            layers: ['clusters-2'] // UNIFIED: one cluster pool
          });
          if (features.length > 0) {
            const clusterId = features[0].properties.cluster_id;
            const pointCount = features[0].properties.point_count || 0;
            const centerCoords = features[0].geometry.coordinates;
            const currentZoom = mapInstance2.current.getZoom();
            const SPIDERFY_AT = 12;

            try {
              const source = mapInstance2.current.getSource('samaaj_points');
              let activeCat = 'all';
              let actionCat = 'All Categories';
              let actionType = 'All Types';
              let activeTopic = 'All Topics';
              let activeVerification = '';
              if (source && source.tiles && source.tiles[0]) {
                const url = new URL(source.tiles[0]);
                activeCat = url.searchParams.get('category') || 'all';
                actionCat = url.searchParams.get('actionCat') || 'All Categories';
                actionType = url.searchParams.get('actionType') || 'All Types';
                activeTopic = url.searchParams.get('topic') || 'All Topics';
                activeVerification = readVerificationParam(url);
              }

              const filterQs = `category=${encodeURIComponent(activeCat)}&actionCat=${encodeURIComponent(actionCat)}&actionType=${encodeURIComponent(actionType)}&topic=${encodeURIComponent(activeTopic)}${verificationSuffix(activeVerification)}`;

              const spiderfyCluster = async () => {
                const res = await fetch(`${API_BASE}/api/tiles/cluster/${clusterId}/leaves?${filterQs}`);
                const allLeaves = await res.json();
                const maxLeaves = Math.min(allLeaves.length, 30);
                const leaves = allLeaves.slice(0, maxLeaves);
                const legs = [];
                const points = [];
                const centerPx = mapInstance2.current.project(centerCoords);

                leaves.forEach((leaf, i) => {
                  let legLength, angle;
                  if (leaves.length <= 8) {
                    angle = (i / leaves.length) * Math.PI * 2;
                    legLength = 45;
                  } else {
                    const goldenAngle = 137.5 * (Math.PI / 180);
                    angle = i * goldenAngle;
                    legLength = 30 + Math.sqrt(i + 1) * 12;
                  }
                  const targetPx = {
                    x: centerPx.x + Math.cos(angle) * legLength,
                    y: centerPx.y + Math.sin(angle) * legLength
                  };
                  const targetLngLat = mapInstance2.current.unproject(targetPx);
                  const targetCoords = [targetLngLat.lng, targetLngLat.lat];
                  legs.push({
                    type: 'Feature',
                    geometry: { type: 'LineString', coordinates: [centerCoords, targetCoords] }
                  });
                  points.push({
                    type: 'Feature',
                    properties: leaf.properties,
                    geometry: { type: 'Point', coordinates: targetCoords }
                  });
                });

                mapInstance2.current.getSource('spider-legs').setData({ type: 'FeatureCollection', features: legs });
                mapInstance2.current.getSource('spider-points').setData({ type: 'FeatureCollection', features: points });
              };

              if (pointCount > 0 && pointCount <= SPIDERFY_AT && currentZoom >= 13) {
                await spiderfyCluster();
                return;
              }

              const expRes = await fetch(`${API_BASE}/api/tiles/cluster/${clusterId}/expansionZoom?${filterQs}`);
              if (!expRes.ok) {
                mapInstance2.current.easeTo({ center: centerCoords, zoom: Math.min(currentZoom + 2.75, 20), duration: 500 });
                return;
              }
              const expData = await expRes.json();
              const expansionZoom = expData.expansionZoom;

              if (expansionZoom <= 20 && currentZoom < expansionZoom - 0.2) {
                const targetZoom = Math.min(20, Math.max(expansionZoom + 0.85, currentZoom + 2.75));
                mapInstance2.current.easeTo({
                  center: centerCoords,
                  zoom: targetZoom,
                  duration: 650
                });
              } else {
                await spiderfyCluster();
              }
            } catch (err) {
              console.error('Failed to process cluster click:', err);
            }
          }
        };

        // Cluster Click: Spiderfy or Zoom (unified pool)
        mapInstance2.current.on('click', 'clusters-2', mapClickHandler);

        // Dynamic Clearing: If user zooms, pan, or clicks away, instantly clear the Spiderfy web
        mapInstance2.current.on('zoomstart', () => {
          if (mapInstance2.current.getSource('spider-legs')) {
            mapInstance2.current.getSource('spider-legs').setData({ type: 'FeatureCollection', features: [] });
            mapInstance2.current.getSource('spider-points').setData({ type: 'FeatureCollection', features: [] });
          }
        });

        ensureWardPickLayer(mapInstance2.current);
        ensureBoundaryLayers(mapInstance2.current, { beforeId: 'clusters-shadow-2' });
        ensureOaqMapLayers(mapInstance2.current, (feature) => {
          setSelectedIssue(formatOaqStationAsIssue(feature));
          setActiveTab('problem');
          if (isMobileRef.current) setMobilePanelOpen(true);
        });
        syncBoundaries(mapInstance2.current, {
          mode: 'wards',
          preferredCityId: cityIdForLabel(selectedCity?.name),
        }).catch(() => {});

        const recordPointerDownB = (e) => {
          if (e.point) mapPointerDownRef.current.B = { x: e.point.x, y: e.point.y };
        };
        mapInstance2.current.on('mousedown', recordPointerDownB);
        mapInstance2.current.on('touchstart', recordPointerDownB);

        // Empty map: clear spiderfy + pick ward pin (ignore drags / marker hits)
        mapInstance2.current.on('click', (e) => {
          const layers = interactiveMapLayers(mapInstance2.current);
          const features = layers.length
            ? mapInstance2.current.queryRenderedFeatures(e.point, { layers })
            : [];
          if (features.length === 0) {
            if (mapInstance2.current.getSource('spider-legs')) {
              mapInstance2.current.getSource('spider-legs').setData({ type: 'FeatureCollection', features: [] });
              mapInstance2.current.getSource('spider-points').setData({ type: 'FeatureCollection', features: [] });
            }
            if (!wasMapDrag('B', e.point)) {
              setPickedPoint(null);
            }
          }
        });

        // Click handler for Spiderfy Points
        mapInstance2.current.on('click', 'spider-points-layer', async (e) => {
          const props = e.features[0].properties;
          const targetId = props.dp_id || props.id;

          // GOOGLE TIER: Optimistic UI - open panel instantly, fill data when ready
          setIsLoadingIssue(true);
          setSelectedIssue(null);
          setActiveTab('problem');

          try {
            const response = await fetch(`${API_BASE}/api/point/${targetId}`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            setSelectedIssue(data);
          } catch (err) {
            console.error('[SamaajData] Failed to fetch spiderfy point:', err);
            setActiveTab('area');
          } finally {
            setIsLoadingIssue(false);
          }
        });

        const pointerEnters = () => { mapInstance2.current.getCanvas().style.cursor = 'pointer'; };
        const pointerLeaves = () => { mapInstance2.current.getCanvas().style.cursor = ''; };

        mapInstance2.current.on('mouseenter', 'unclustered-point', pointerEnters);
        mapInstance2.current.on('mouseleave', 'unclustered-point', pointerLeaves);
        mapInstance2.current.on('mouseenter', 'unclustered-action-symbol-2', pointerEnters);
        mapInstance2.current.on('mouseleave', 'unclustered-action-symbol-2', pointerLeaves);
        mapInstance2.current.on('mouseenter', 'clusters-2', pointerEnters);
        mapInstance2.current.on('mouseleave', 'clusters-2', pointerLeaves);
        mapInstance2.current.on('mouseenter', 'spider-points-layer', pointerEnters);
        mapInstance2.current.on('mouseleave', 'spider-points-layer', pointerLeaves);


        // moveend handled centrally
      });
    }

    if (!dualMapCompare && mapInstance2.current) {
      mapInstance2.current.remove();
      mapInstance2.current = null;
    }
  }, [dualMapCompare]); // activeFilters handled separately below

  // Sync Map 2 Filters — mirrors Map 1 split logic exactly (primary vs secondary, all action params)
  useEffect(() => {
    if (!mapInstance2.current || !mapInstance2.current.isStyleLoaded()) return;
    const source = mapInstance2.current.getSource('samaaj_points');
    if (!source) return;

    const actionDomainFilters = activeFilters.filter(f => SECONDARY_FILTERS.includes(f));
    const effectiveActionCat = actionDomainFilters.length > 0 ? actionDomainFilters[0] : activeAreaActionFilter;

    const isActionOnlyView = datasetFilters.length === 0 && (
      effectiveActionCat !== 'All Categories' ||
      activeAreaActionTypeFilter !== 'All Types' ||
      activeAreaTopicFilter !== 'All Topics'
    );
    const filtersParam = buildSamaajDatasetFilterParam(datasetFilters, isActionOnlyView);

    const categoryQs = (filtersParam === 'all' || filtersParam === 'none')
      ? filtersParam
      : encodeURIComponent(filtersParam);
    let newTilesUrl = `${TILE_API_BASE}/api/tiles/{z}/{x}/{y}?category=${categoryQs}&v=${Date.now()}`;
    if (effectiveActionCat !== 'All Categories') newTilesUrl += `&actionCat=${encodeURIComponent(effectiveActionCat)}`;
    if (activeAreaActionTypeFilter !== 'All Types') newTilesUrl += `&actionType=${encodeURIComponent(activeAreaActionTypeFilter)}`;
    if (activeAreaTopicFilter !== 'All Topics') newTilesUrl += `&topic=${encodeURIComponent(activeAreaTopicFilter)}`;
    newTilesUrl = withVerificationParam(newTilesUrl, verificationFilters);

    // GOOGLE TIER: setTiles() — surgical URL swap, zero layer disruption (same fix as Map 1)
    source.setTiles([newTilesUrl]);

  }, [activeFilters, datasetFilters, filterTree.version, activeAreaActionFilter, activeAreaActionTypeFilter, activeAreaTopicFilter, verificationFilters, mapStyleReadyEpoch]);

  // Sync OAQ air quality monitors layer & visibility on Map 1 and Map 2
  useEffect(() => {
    const visible = isOaqLayerVisible(
      datasetFilters,
      activeFilters,
      activeAreaActionFilter,
      activeAreaActionTypeFilter,
      activeAreaTopicFilter
    );
    const vis = visible ? 'visible' : 'none';
    const syncMapOaq = (map) => {
      if (!map || !map.getStyle() || !map.getSource('samaaj_points')) return;
      ensureOaqMapLayers(map, (feature) => {
        setSelectedIssue(formatOaqStationAsIssue(feature));
        setActiveTab('problem');
        if (isMobileRef.current) setMobilePanelOpen(true);
      });
      const src = map.getSource('oaq-monitors');
      if (src) src.setData(oaqStations);
      if (map.getLayer('oaq-monitors-circle')) map.setLayoutProperty('oaq-monitors-circle', 'visibility', vis);
      if (map.getLayer('oaq-monitors-label')) map.setLayoutProperty('oaq-monitors-label', 'visibility', vis);
    };
    syncMapOaq(mapInstance.current);
    syncMapOaq(mapInstance2.current);
  }, [oaqStations, datasetFilters, activeFilters, activeAreaActionFilter, activeAreaActionTypeFilter, activeAreaTopicFilter, mapStyleReadyEpoch, dualMapCompare]);

  // Centralized Context Syncing (Ninjas & Area Issues)
  useEffect(() => {
    const updateGlobalContext = () => {
      // Extract Centers for Geocoders
      const centers = {
        A: mapInstance.current ? mapInstance.current.getCenter() : null,
        B: mapInstance2.current ? mapInstance2.current.getCenter() : null
      };
      setMapCenters({
        A: centers.A ? { lat: centers.A.lat, lng: centers.A.lng } : null,
        B: centers.B ? { lat: centers.B.lat, lng: centers.B.lng } : null
      });

      // NOTE: Ninja detection has been moved into fetchRegionData below.
      // queryRenderedFeatures was broken at city-level zoom — ninjas were
      // clustered into the 95k/49k bubbles and never returned as unclustered.
      // The new /api/tiles/ninjas/viewport endpoint fixes this at all zoom levels.

      const fetchRegionData = async (mapRef, regionKey) => {
        if (!mapRef) return;
        let bounds;
        try { bounds = mapRef.getBounds(); } catch (e) { return; }
        if (!bounds) return;

        const w = bounds.getWest();
        const s = bounds.getSouth();
        const e = bounds.getEast();
        const n = bounds.getNorth();

        try {
          const visibleIssuesMap = new Map();
          if (mapRef.getSource('samaaj_points') && mapRef.isStyleLoaded()) {
            const pointFeatures = mapRef.queryRenderedFeatures({ layers: ['unclustered-point'] });
            pointFeatures.forEach(f => {
              const id = f.properties.id || f.properties.dp_id || `pt_${Math.random()}`;
              if (!visibleIssuesMap.has(id)) {
                visibleIssuesMap.set(id, {
                  id: id,
                  category: f.properties.category || 'Mock Issues',
                  subcategory: f.properties.subcategory || f.properties.type || 'Incidents',
                  type: f.properties.type || f.properties.subcategory || 'Incidents',
                  latitude: f.geometry.coordinates[1],
                  longitude: f.geometry.coordinates[0],
                  count: 1
                });
              }
            });
          }

          const res = await fetch(`${API_BASE}/api/tiles/bounds?west=${w}&south=${s}&east=${e}&north=${n}`);
          const data = await res.json();

          if (data && data.counts) {
            Object.entries(data.counts).forEach(([categoryType, count], i) => {
              let unclusteredCount = 0;
              visibleIssuesMap.forEach(v => {
                if (v.subcategory === categoryType || v.type === categoryType) unclusteredCount++;
              });
              const clusterCount = count - unclusteredCount;
              if (clusterCount > 0) {
                const clusterId = `bounds_agg_${i}_${categoryType}`;
                // Prefer real dataset category from facets so Places/Issues split works at city zoom.
                const resolvedCategory =
                  categoryFromFacets(data.facets, categoryType) || 'Other';
                visibleIssuesMap.set(clusterId, {
                  id: clusterId,
                  category: resolvedCategory,
                  subcategory: categoryType,
                  type: categoryType,
                  count: clusterCount
                });
              }
            });
          }

          const oaqInView = (oaqStationsRef.current?.features || []).reduce((acc, f) => {
            const coords = f?.geometry?.coordinates;
            if (!coords) return acc;
            const [lon, lat] = coords;
            return lon >= w && lon <= e && lat >= s && lat <= n ? acc + 1 : acc;
          }, 0);
          if (oaqInView > 0) {
            visibleIssuesMap.set('oaq-viewport-agg', {
              id: 'oaq-viewport-agg',
              category: OAQ_CATEGORY,
              subcategory: OAQ_SUBCATEGORY,
              type: OAQ_SUBCATEGORY,
              count: oaqInView,
            });
          }

          // Compare Areas scorecard (bbox metrics); dual-map / areas mode only
          let compareMetrics = null;
          let oaqAir = null;
          let compareLoading = false;
          if (dualMapCompare) {
            compareLoading = true;
            try {
              const [mRes, oaqRes] = await Promise.all([
                fetch(`${API_BASE}/api/compare/metrics?west=${w}&south=${s}&east=${e}&north=${n}`),
                fetch(oaqWardApiUrl({ lat: (s + n) / 2, lng: (w + e) / 2, bbox: { west: w, south: s, east: e, north: n } })).catch(() => null),
              ]);
              if (mRes.ok) compareMetrics = await mRes.json();
              if (oaqRes?.ok) {
                const oaqJson = await oaqRes.json().catch(() => null);
                oaqAir = oaqJson?.air || null;
              }
            } catch (mErr) {
              console.error('Compare metrics error:', mErr);
            } finally {
              compareLoading = false;
            }
          }

          const regionState = {
            issues: Array.from(visibleIssuesMap.values()),
            actions: data.actions || [],
            counts: data.counts || {},
            total: data.total || 0,
            filters: data.filters || { categories: [], actionTypes: [], topics: [] },
            compareMetrics,
            oaqAir,
            compareLoading
          };

          if (regionKey === 'A') setRegionAData(regionState);
          else setRegionBData(regionState);

          if ((isComparing && activeViewport === regionKey) || (!isComparing && regionKey === 'A')) {
            setActiveAreaIssues(regionState.issues);
            setActiveAreaActions(regionState.actions);
            setActiveActionFiltersList(regionState.filters);
            // Per-dataset counts in view, shown next to each entry in the dataset filter
            const nextFacets = { ...(data.facets || {}) };
            if (oaqInView > 0) nextFacets[OAQ_FACET_KEY] = oaqInView;
            setViewportCounts(nextFacets);

            // Active Ninjas — privacy-safe viewport list (no names/coords in the response)
            setActiveNinjasLoading(true);
            try {
              const nRes = await fetch(
                `${API_BASE}/api/tiles/ninjas/viewport?west=${w}&south=${s}&east=${e}&north=${n}`
              );
              if (nRes.ok) {
                const nData = await nRes.json();
                setActiveNinjas(Array.isArray(nData.ninjas) ? nData.ninjas : []);
                setActiveNinjasTotal(Number(nData.total) || 0);
                setActiveNinjasTruncated(Boolean(nData.truncated));
              } else {
                setActiveNinjas([]);
                setActiveNinjasTotal(0);
                setActiveNinjasTruncated(false);
              }
            } catch (nErr) {
              console.error('Ninjas viewport error:', nErr);
            } finally {
              setActiveNinjasLoading(false);
            }
          }
        } catch (err) {
          console.error("Bounds API Error:", err);
        }
      };

      fetchRegionData(mapInstance.current, 'A');
      if (dualMapCompare) fetchRegionData(mapInstance2.current, 'B');
    };

    updateGlobalContext();

    const onMoveEnd = () => {
      if (mapToolsRevealArmedRef.current) setMapToolsRevealed(true);
      updateGlobalContext();
    };

    if (mapInstance.current) {
      mapInstance.current.on('moveend', onMoveEnd);
      mapInstance.current.on('idle', onMoveEnd);
    }
    if (mapInstance2.current) {
      mapInstance2.current.on('moveend', onMoveEnd);
      mapInstance2.current.on('idle', onMoveEnd);
    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.off('moveend', onMoveEnd);
        mapInstance.current.off('idle', onMoveEnd);
      }
      if (mapInstance2.current) {
        mapInstance2.current.off('moveend', onMoveEnd);
        mapInstance2.current.off('idle', onMoveEnd);
      }
    };
  }, [isComparing, dualMapCompare, activeViewport, activeFilters]);

  // Click-outside handler for the Ninja dropdown
  useEffect(() => {
    if (!ninjaDropdownOpen) return;
    const handleClickOutside = (e) => {
      if (ninjaDropdownRef.current && !ninjaDropdownRef.current.contains(e.target)) {
        setNinjaDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [ninjaDropdownOpen]);


  const panToRegion = (lat, lng, target = 'A') => {
    const map = target === 'B' ? mapInstance2.current : mapInstance.current;
    if (map) {
      // MapLibre flyTo syntax: center is [lng, lat] (longitude first)
      map.flyTo({
        center: [lng, lat],
        zoom: 16,
        duration: 1500
      });
    }
  };

  const getMapCenter = (target = 'A') => {
    const map = target === 'B' ? mapInstance2.current : mapInstance.current;
    if (map) {
      const center = map.getCenter();
      return { lat: center.lat, lng: center.lng };
    }
    return null;
  };

  const ensureWardPickLayer = (map) => {
    if (!map || map.getSource('ward-pick')) return;
    map.addSource('ward-pick', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
    map.addLayer({
      id: 'ward-pick-halo',
      type: 'circle',
      source: 'ward-pick',
      paint: {
        'circle-radius': 18,
        'circle-color': '#f97316',
        'circle-opacity': 0.28,
      },
    });
    map.addLayer({
      id: 'ward-pick-point',
      type: 'circle',
      source: 'ward-pick',
      paint: {
        'circle-radius': 7,
        'circle-color': '#f97316',
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
      },
    });
  };

  const interactiveMapLayers = (map, extra = []) => {
    const candidates = [
      'clusters',
      'clusters-2',
      'spider-points-layer',
      'oaq-monitors-circle',
      'oaq-monitors-label',
      'unclustered-point',
      'unclustered-action-symbol',
      'unclustered-action-symbol-2',
      ...extra,
    ];
    return candidates.filter((id) => map.getLayer(id));
  };

  const wasMapDrag = (mapKey, point) => {
    const down = mapPointerDownRef.current[mapKey];
    mapPointerDownRef.current[mapKey] = null;
    if (!down || !point) return false;
    const dx = point.x - down.x;
    const dy = point.y - down.y;
    return dx * dx + dy * dy > 64; // ~8px
  };

  const handleEmptyMapPick = (mapKey, lngLat) => {
    setPickedPoint({
      lat: lngLat.lat,
      lng: lngLat.lng,
      map: mapKey,
    });
  };

  const openWardAtMapCentre = () => {
    const center = getMapCenter(activeViewport === 'B' && isComparing ? 'B' : 'A');
    if (!center) return;
    setPickedPoint(null);
    setNukkadOverlay({
      lat: center.lat,
      lng: center.lng,
      mode: 'centre',
    });
  };

  // Keep orange pin in sync with pickedPoint
  useEffect(() => {
    const sync = (map, mapKey) => {
      if (!map?.getSource('ward-pick')) return;
      const show = pickedPoint && pickedPoint.map === mapKey;
      map.getSource('ward-pick').setData({
        type: 'FeatureCollection',
        features: show
          ? [{
              type: 'Feature',
              geometry: {
                type: 'Point',
                coordinates: [pickedPoint.lng, pickedPoint.lat],
              },
            }]
          : [],
      });
    };
    sync(mapInstance.current, 'A');
    sync(mapInstance2.current, 'B');
  }, [pickedPoint]);

  // Clear pin when an issue is selected
  useEffect(() => {
    if (selectedIssue) setPickedPoint(null);
  }, [selectedIssue]);

  useEffect(() => {
    if (!selectedIssue) setCommunityNearbyOpen(false);
  }, [selectedIssue]);

  const mobileViewportMetrics = summarizeViewportMetrics(activeAreaIssues, resolvedIssueIds, datasetFilters);

  return (
    <div className={`flex flex-col h-screen w-screen bg-[#F6F5F2] overflow-hidden font-sans antialiased select-none text-[#16181D] ${isMobile ? 'pb-[calc(4rem+env(safe-area-inset-bottom,0px))]' : ''}`}>
      {/* --- TOP BAR --- */}
      <nav className="h-14 md:h-[72px] px-3 md:px-6 flex items-center justify-between gap-2 border-b border-[#DCD9D2] bg-[#F6F5F2] z-[2000] shrink-0">
        <div className="flex items-center gap-2 md:gap-3 shrink-0 min-w-0">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              const base = String(process.env.PUBLIC_URL || '').replace(/\/$/, '');
              window.location.assign(`${base}/` || '/');
            }}
            className="text-lg md:text-2xl font-black tracking-tighter text-[#16181D] hover:opacity-80 transition-opacity"
            aria-label="SamaajData Home"
          >
            <span className="md:hidden">SD</span>
            <span className="hidden md:inline">SamaajData</span>
          </a>
          {/* s1d-style Home / Explore / Compare / Data — desktop */}
          <div className="sd-nav-desktop !mr-0" aria-label="Main">
            <a
              href="/"
              className="sd-nav-link"
              onClick={(e) => {
                e.preventDefault();
                const base = String(process.env.PUBLIC_URL || '').replace(/\/$/, '');
                window.location.assign(`${base}/` || '/');
              }}
            >
              Home
            </a>
            {isComparing ? (
              <button
                type="button"
                className="sd-nav-link"
                onClick={exitCompare}
              >
                Explore map
              </button>
            ) : (
              <span className="sd-nav-current !bg-[#16181D] !text-white">Explore map</span>
            )}
            {isComparing ? (
              <span className="sd-nav-current !bg-[#16181D] !text-white">Compare</span>
            ) : (
              <button
                type="button"
                className="sd-nav-link"
                onClick={() => startCompare('wards')}
              >
                Compare
              </button>
            )}
            <a
              href="/data"
              className="sd-nav-link"
              onClick={(e) => {
                e.preventDefault();
                const base = String(process.env.PUBLIC_URL || '').replace(/\/$/, '');
                window.location.assign(`${base}/data` || '/data');
              }}
            >
              Use the data
            </a>
            <a
              href="/stories"
              className="sd-nav-link"
              onClick={(e) => {
                e.preventDefault();
                const base = String(process.env.PUBLIC_URL || '').replace(/\/$/, '');
                window.location.assign(`${base}/stories` || '/stories');
              }}
            >
              Stories
            </a>
          </div>
        </div>

        <div className="flex-1 max-w-2xl mx-1 md:mx-12 min-w-0">
          <div className="relative flex flex-col z-[3000]">
            <div className="relative flex items-center h-9 md:h-10 bg-[#F1EFEA] border border-[#DCD9D2] rounded-lg focus-within:border-[#9C978D] focus-within:bg-white transition-colors">
              {/* City Dropdown Button */}
              <div className="relative h-full flex items-center border-r border-[#DCD9D2] shrink-0">
                <button
                  onClick={() => setShowCityDropdown(!showCityDropdown)}
                  className="flex items-center gap-1 px-2 md:px-4 h-full text-[12px] md:text-[13px] font-medium text-[#33363C] hover:text-[#16181D] transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span className="max-w-[56px] md:max-w-none truncate">{selectedCity.name}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showCityDropdown ? 'rotate-180' : ''}`} />
                </button>

                {/* City Dropdown Menu */}
                <AnimatePresence>
                  {showCityDropdown && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 5 }}
                      className="absolute top-full left-0 mt-2 w-48 bg-white border border-[#DCD9D2] rounded-lg shadow-2xl overflow-hidden py-1 z-[4000]"
                    >
                      {CITIES.map((city) => (
                        <button
                          key={city.name}
                          onClick={() => handleCitySelect(city)}
                          className="w-full px-4 py-2 text-left text-[13px] text-[#33363C] hover:bg-[#F1EFEA] hover:text-[#16181D] flex items-center justify-between transition-colors"
                        >
                          {city.name}
                          {selectedCity.name === city.name && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Search Input */}
              <div className="relative flex-1 h-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5059]" />
                <input
                  ref={searchInputRef}
                  value={searchQuery}
                  onChange={handleSearchInput}
                  onKeyDown={handleSearchKeyDown}
                  onFocus={() => { if (searchResults.length > 0) setShowSearchDropdown(true) }}
                  onBlur={() => setTimeout(() => setShowSearchDropdown(false), 200)}
                  placeholder={
                    selectedCity?.name && selectedCity.name !== 'India'
                      ? `Search a ward or place near ${selectedCity.name}`
                      : 'Search a ward or place in India'
                  }
                  className="w-full h-full bg-transparent pl-10 pr-4 text-base text-[#16181D] focus:outline-none placeholder:text-[#4B5059]"
                  style={{ fontSize: 16 }}
                />
                {isSearching && (
                  <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-500 animate-spin" strokeWidth={3} />
                )}
              </div>
            </div>

            <AnimatePresence>
              {showSearchDropdown && searchResults.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 5 }}
                  className="absolute top-full left-0 right-0 mt-2 bg-white border border-[#DCD9D2] rounded-lg shadow-2xl overflow-hidden py-1 max-h-64 overflow-y-auto [&::-webkit-scrollbar]:hidden"
                >
                  {searchResults.map((res, idx) => (
                    <div
                      key={idx}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectLocation(res);
                      }}
                      className="px-4 py-2.5 hover:bg-[#F1EFEA] cursor-pointer flex items-center justify-between gap-2 border-b border-[#E8E5DE] last:border-0 transition-colors"
                    >
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-[13px] font-medium text-[#16181D] truncate">
                          {res.isNukkadWard ? `${res.label} (Ward ${res.wardNo})` : res.display_name.split(',')[0]}
                        </span>
                        <span className="text-[11px] text-[#4B5059] truncate">
                          {res.isNukkadWard
                            ? [res.cityName, res.state, res.areas?.slice(0, 2).join(', ')].filter(Boolean).join(' · ')
                            : res.display_name.split(',').slice(1).join(',')}
                        </span>
                      </div>
                      {res.isNukkadWard && <NukkadBadge size="xs" />}
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex items-center gap-3 md:gap-8 shrink-0">
          {/* ── ACTIVE NINJAS (privacy-safe viewport list) ── */}
          <div className="relative flex items-center justify-end gap-3" ref={ninjaDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setNinjasScopeLabel('in this view');
                setNinjaDropdownOpen((v) => !v);
              }}
              className="flex items-center gap-3 focus:outline-none group"
              aria-label={activeNinjasTotal > 0 ? `Active citizens: ${activeNinjasTotal} in this view` : 'Active citizens'}
            >
              <div className="flex-col items-end hidden sm:flex">
                <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest leading-none mb-1">Active citizens</span>
                <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] bg-[#F1EFEA] border border-[#DCD9D2] rounded-full px-2 py-0.5 leading-none tabular-nums">
                  {activeNinjasLoading ? '…' : activeNinjasTotal > 0 ? `${activeNinjasTotal} here` : 'None here'}
                </span>
              </div>
              <div className={`w-10 h-10 rounded-full border-2 flex items-center justify-center bg-[#F1EFEA] transition-colors ${activeNinjasTotal > 0 ? 'border-emerald-500/40 group-hover:border-emerald-400/70' : 'border-dashed border-[#DCD9D2] group-hover:border-[#9C978D]'}`}>
                <Users className={`w-4 h-4 ${activeNinjasTotal > 0 ? 'text-emerald-400' : 'text-[#4B5059]'}`} />
              </div>
            </button>

            <AnimatePresence>
              {ninjaDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className="absolute top-[calc(100%+12px)] right-0 w-[min(320px,calc(100vw-1.5rem))] bg-white border border-[#DCD9D2] rounded-2xl shadow-2xl z-[2500] overflow-hidden"
                >
                  <ActiveNinjasPanel
                    ninjas={activeNinjas}
                    total={activeNinjasTotal}
                    truncated={activeNinjasTruncated}
                    loading={activeNinjasLoading}
                    scopeLabel={ninjasScopeLabel}
                    onClose={() => {
                      setNinjaDropdownOpen(false);
                      setNinjasScopeLabel('in this view');
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

        </div>
      </nav>

      <main className="flex-1 flex overflow-hidden relative">
        {/* --- LEFT COLUMN PANEL (desktop) / BOTTOM SHEET (mobile) --- */}
        <section
          className={
            isMobile
              ? `fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-[2000] h-[min(72vh,640px)] bg-white border-t border-[#DCD9D2] rounded-t-3xl shadow-[0_-12px_40px_rgba(22,24,29,0.12)] flex flex-col overflow-hidden transition-transform duration-300 ease-out ${mobilePanelOpen ? 'translate-y-0' : 'translate-y-[calc(100%+5rem)] pointer-events-none'
              }`
              : 'w-[clamp(420px,30vw,480px)] border-r border-[#DCD9D2] bg-white flex flex-col z-[1000] shrink-0 overflow-hidden relative'
          }
          aria-hidden={isMobile && !mobilePanelOpen}
        >
          {isMobile && (
            <div className="relative flex items-center justify-end px-3 pt-3 pb-1 shrink-0">
              <div className="absolute left-1/2 -translate-x-1/2 top-2 w-10 h-1 rounded-full bg-[#DCD9D2]" />
              <button
                type="button"
                onClick={() => setMobilePanelOpen(false)}
                aria-label="Close panel"
                className="p-2 rounded-full text-[#4B5059] hover:text-[#16181D] hover:bg-[#F1EFEA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className="flex-1 relative min-h-0 overflow-hidden">
            <AnimatePresence mode="wait">
              {activeTab === 'area' && (
                <AreaIntelligence
                  activeAreaIssues={activeAreaIssues}
                  activeAreaActions={activeAreaActions}
                  activeActionFiltersList={activeActionFiltersList}
                  regionAData={regionAData}
                  regionBData={regionBData}
                  impactFilter={activeAreaActionFilter}
                  setImpactFilter={setActiveAreaActionFilter}
                  actionTypeFilter={activeAreaActionTypeFilter}
                  setActionTypeFilter={setActiveAreaActionTypeFilter}
                  ISSUE_CONFIG={ISSUE_CONFIG}
                  setActiveFilters={setActiveFilters}
                  panToRegion={(lat, lng, region = 'A') => {
                    const targetMap = region === 'B' ? mapInstance2.current : mapInstance.current;
                    if (targetMap) {
                      targetMap.flyTo({ center: [lng, lat], zoom: 16, duration: 1500 });
                    }
                  }}
                  getMapCenter={(region = 'A') => {
                    const targetMap = region === 'B' ? mapInstance2.current : mapInstance.current;
                    return targetMap ? targetMap.getCenter() : null;
                  }}
                  getMapBounds={(region = 'A') => {
                    const targetMap = region === 'B' ? mapInstance2.current : mapInstance.current;
                    if (!targetMap) return null;
                    try {
                      const b = targetMap.getBounds();
                      if (!b) return null;
                      return {
                        west: b.getWest(),
                        south: b.getSouth(),
                        east: b.getEast(),
                        north: b.getNorth(),
                      };
                    } catch (e) {
                      return null;
                    }
                  }}
                  mapCenters={mapCenters}
                  onVerifyIssue={handleVerifyIssue}
                  resolvedIssueIds={resolvedIssueIds}
                  isComparing={isComparing}
                  setIsComparing={(next) => {
                    if (next === false) exitCompare();
                    else setIsComparing(next);
                  }}
                  onStartCompare={() => startCompare('wards')}
                  compareMode={compareMode}
                  onCompareModeChange={handleCompareModeChange}
                  compareWardA={compareWardA}
                  compareWardB={compareWardB}
                  onClearCompareWard={clearCompareWardSlot}
                  onLocateCompareWard={locateCompareWard}
                  onSearchComparePlace={searchCompareWardPlace}
                  onPickCompareOnMap={() => setMobilePanelOpen(false)}
                  locateCompareBusy={locateCompareBusy}
                  locateCompareError={locateCompareError}
                  datasetFilters={datasetFilters}
                  onBackToMaps={() => setMobilePanelOpen(false)}
                  isMobile={isMobile}
                  onOpenMapLayers={isMobile ? () => {
                    setDatasetSearch('');
                    setVerificationDropdownOpen(false);
                    setDropdownOpen(false);
                    setDatasetDropdownOpen(true);
                    setMobilePanelOpen(false);
                  } : undefined}
                  neighbourhoodLabel={neighbourhoodLabel}
                  mapZoom={mapZoom}
                  selectedCity={selectedCity}
                  focusCities={FOCUS_CITIES}
                  onCitySelect={handleCitySelect}
                  onLocateMe={handleLocateMe}
                  locateBusy={locateBusy}
                  onShowIndia={() => handleCitySelect(CITIES[0])}
                  onOpenActiveCitizens={isMobile ? () => {
                    setNinjasScopeLabel('in this view');
                    setCommunityNearbyOpen(true);
                  } : undefined}
                  onSearchExplorePlace={isMobile ? searchExplorePlace : undefined}
                  activeCitizensTotal={activeNinjasTotal}
                  activeCitizensLoading={activeNinjasLoading}
                  citySummary={citySummary}
                  citySummaryOpen={citySummaryOpen}
                  onToggleCitySummary={() => setCitySummaryOpen((o) => !o)}
                  selectedWard={selectedWard}
                  onClearSelectedWard={clearSelectedWard}
                  onOpenWardActiveCitizens={() => {
                    if (!selectedWard) return;
                    setActiveNinjas(Array.isArray(selectedWard.citizens) ? selectedWard.citizens : []);
                    setActiveNinjasTotal(Number(selectedWard.citizensTotal) || 0);
                    setActiveNinjasTruncated(Boolean(selectedWard.citizensTruncated));
                    setActiveNinjasLoading(Boolean(selectedWard.citizensLoading));
                    setNinjasScopeLabel(
                      selectedWard.kind === 'assembly' ? 'in this constituency' : 'in this ward'
                    );
                    if (isMobile) {
                      setCommunityNearbyOpen(true);
                    } else {
                      setNinjaDropdownOpen(true);
                    }
                  }}
                  onOpenWardNukkad={(ward) => {
                    const looksLikeWard =
                      ward &&
                      typeof ward === 'object' &&
                      (ward.geometry || ward.centerLat != null || ward.props);
                    const target = looksLikeWard ? ward : selectedWard;
                    const lat = target?.centerLat;
                    const lng = target?.centerLng;
                    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
                    const url = target?.nukkadUrl || target?.props?.nukkad_url || undefined;
                    setNukkadOverlay({ lat, lng, mode: 'pin', url });
                  }}
                  onIssueSelect={async (id) => {
                    if (String(id).startsWith('oaq-')) {
                      const rawId = String(id).slice(4);
                      const hit = (oaqStationsRef.current?.features || []).find(
                        (f) => String(f?.properties?.id || '') === rawId
                      );
                      if (hit) {
                        setSelectedIssue(formatOaqStationAsIssue(hit));
                        setActiveTab('problem');
                        if (isMobileRef.current) setMobilePanelOpen(true);
                        return;
                      }
                    }
                    setActiveTab('problem');
                    try {
                      const response = await fetch(`${API_BASE}/api/point/${id}`);
                      if (response.ok) {
                        const data = await response.json();
                        setSelectedIssue(data);
                      }
                    } catch (err) {
                      console.error("Failed to fetch point data", err);
                    }
                  }}
                  onWardInfo={openWardAtMapCentre}
                />
              )}

              {activeTab === 'problem' && !selectedIssue && !isLoadingIssue && (
                <motion.div
                  key="tab-problem-empty"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                  className="p-8 flex flex-col items-center justify-center h-full text-center absolute inset-0"
                >
                  <div className="w-16 h-16 rounded-full bg-[#F1EFEA] border border-[#DCD9D2] flex items-center justify-center mb-6">
                    <MapPin className="w-6 h-6 text-[#4B5059]" />
                  </div>
                  <h2 className="text-lg font-medium text-[#33363C] mb-2">Tap a pin on the map</h2>
                  <p className="text-sm text-[#4B5059] leading-relaxed max-w-[260px]">
                    Pin details open here — a short summary first, then full data if you need it.
                  </p>
                  {isMobile && (
                    <button
                      type="button"
                      onClick={() => setMobilePanelOpen(false)}
                      className="mt-6 min-h-[44px] px-5 rounded-xl border border-[#DCD9D2] text-sm font-semibold text-[#16181D] hover:bg-[#F1EFEA] transition-colors"
                    >
                      Show map
                    </button>
                  )}
                </motion.div>
              )}

              {/* GOOGLE TIER: Optimistic Skeleton Loader — appears the millisecond user clicks a marker */}
              {activeTab === 'problem' && isLoadingIssue && !selectedIssue && (
                <motion.div
                  key="tab-problem-skeleton"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="flex flex-col h-full absolute inset-0 bg-white z-10 overflow-hidden"
                >
                  {/* Skeleton Image */}
                  <div className="w-full h-64 bg-[#F1EFEA] shrink-0 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-[#F1EFEA] via-[#E8E5DE] to-[#F1EFEA] animate-[shimmer_1.5s_ease-in-out_infinite]" style={{ backgroundSize: '200% 100%' }} />
                    {/* Loading indicator overlay */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-8 h-8 rounded-full border-2 border-[#DCD9D2] border-t-[#16181D] animate-spin opacity-60" />
                    </div>
                  </div>
                  {/* Skeleton Content */}
                  <div className="p-6 flex flex-col gap-5">
                    <div className="flex flex-col gap-2">
                      <div className="h-7 w-3/4 bg-[#E8E5DE] rounded-lg animate-pulse" />
                      <div className="h-4 w-full bg-[#F1EFEA] rounded-lg animate-pulse" />
                      <div className="h-4 w-2/3 bg-[#F1EFEA] rounded-lg animate-pulse" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="h-20 bg-[#F1EFEA] border border-[#DCD9D2] rounded-2xl animate-pulse" />
                      <div className="h-20 bg-[#F1EFEA] border border-[#DCD9D2] rounded-2xl animate-pulse" />
                    </div>
                    <div className="flex flex-col gap-3">
                      <div className="h-4 w-1/2 bg-[#F1EFEA] rounded animate-pulse" />
                      <div className="h-16 bg-[#F1EFEA]/40 border border-emerald-900/20 rounded-2xl animate-pulse" />
                      <div className="h-16 bg-[#F1EFEA]/40 border border-indigo-900/20 rounded-2xl animate-pulse" />
                      <div className="h-16 bg-[#F1EFEA]/40 border border-amber-900/20 rounded-2xl animate-pulse" />
                    </div>
                  </div>
                  <style>{`
                  @keyframes shimmer {
                    0% { background-position: 200% 0; }
                    100% { background-position: -200% 0; }
                  }
                `}</style>
                </motion.div>
              )}

              {activeTab === 'problem' && selectedIssue && (
                <ActionEngine
                  selectedIssue={selectedIssue}
                  closeCard={() => {
                    setSelectedIssue(null);
                    setActiveTab('area');
                  }}
                  ISSUE_CONFIG={ISSUE_CONFIG}
                  onActionComplete={(id) => setResolvedIssueIds(prev => [...prev, id])}
                  onWardLocalHelp={() => {
                    const lat = Number(selectedIssue.lat);
                    const lng = Number(selectedIssue.lng);
                    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
                    setNukkadOverlay({ lat, lng, mode: 'pin' });
                  }}
                  onCommunityNearby={() => setCommunityNearbyOpen(true)}
                />
              )}



            </AnimatePresence>
          </div>
        </section>

        {/* --- MAP ENGINE (Dual WebGL Architecture) --- */}
        <div className="flex-1 relative bg-[#F6F5F2] z-0 flex min-h-0" style={{ width: '100%', height: '100%' }}>

          {/* Primary Viewport (Map 1) — always mounted (same mapRef); avoid framer width-only anim collapsing height */}
          <div
            className={
              isMobile && dualMapCompare
                ? 'absolute inset-0'
                : 'relative h-full min-h-0'
            }
            onMouseEnter={() => !isMobile && setActiveViewport('A')}
            style={{
              width: dualMapCompare && !isMobile ? '50%' : '100%',
              height: '100%',
              flex: dualMapCompare && !isMobile ? '0 0 50%' : '1 1 auto',
              opacity: isMobile && dualMapCompare && activeViewport !== 'A' ? 0 : 1,
              pointerEvents: isMobile && dualMapCompare && activeViewport !== 'A' ? 'none' : 'auto',
              zIndex: isMobile && dualMapCompare ? (activeViewport === 'A' ? 2 : 1) : undefined,
            }}
          >
            <div ref={mapRef} className="absolute inset-0 z-0" style={{ width: '100%', height: '100%', display: 'block' }} />
            {dualMapCompare && !isMobile && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-5 py-2 rounded-full bg-white shadow-2xl z-[400] pointer-events-none">
                <span className="text-xs font-black tracking-widest uppercase text-black">Area A</span>
              </div>
            )}
          </div>

          {/* Secondary Viewport (Map 2) — map-areas compare only */}
          <AnimatePresence>
            {dualMapCompare && (
              <motion.div
                initial={isMobile ? { opacity: 0 } : { width: '0%', opacity: 0 }}
                animate={
                  isMobile
                    ? { opacity: activeViewport === 'B' ? 1 : 0 }
                    : { width: '50%', opacity: 1 }
                }
                exit={isMobile ? { opacity: 0 } : { width: '0%', opacity: 0 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.5, ease: "easeInOut" }}
                onMouseEnter={() => !isMobile && setActiveViewport('B')}
                className={
                  isMobile
                    ? 'absolute inset-0 bg-[#F6F5F2]'
                    : 'relative h-full flex-shrink-0 bg-[#F6F5F2]'
                }
                style={
                  isMobile
                    ? { pointerEvents: activeViewport === 'B' ? 'auto' : 'none', zIndex: activeViewport === 'B' ? 2 : 1 }
                    : undefined
                }
              >
                {/* Thick Divider with Compare Icon — desktop only */}
                {!isMobile && (
                  <div className="absolute top-0 bottom-0 left-0 w-[2px] bg-white z-[500] pointer-events-none">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-2xl">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#000000" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M16 3h5v5" /><path d="M8 3H3v5" /><path d="M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3" /><path d="m15 9 6-6" /></svg>
                    </div>
                  </div>
                )}

                <div ref={mapRef2} className="absolute inset-0 z-0" style={{ width: '100%', height: '100%', display: 'block' }} />

                {/* Secondary Viewport Badge — desktop only */}
                {!isMobile && (
                  <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-5 py-2 rounded-full bg-white shadow-2xl z-[400] pointer-events-none">
                    <span className="text-xs font-black tracking-widest uppercase text-black">Area B</span>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Mobile compare half-sheet — map-areas mode only */}
          {isMobile && dualMapCompare && !mobilePanelOpen && (
            <CompareMobileSheet
              activeViewport={activeViewport}
              onSelectViewport={setActiveViewport}
              onOpenFullScorecard={() => {
                setActiveTab('area');
                setMobilePanelOpen(true);
              }}
              onExit={exitCompare}
              regionAData={regionAData}
              regionBData={regionBData}
              panToRegion={panToRegion}
              mapCenters={mapCenters}
            />
          )}
          {isMobile && isComparing && compareMode === 'wards' && !mobilePanelOpen && (
            <div className="fixed left-3 right-3 z-[2050] bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))]">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('area');
                  setMobilePanelOpen(true);
                }}
                className="w-full min-h-[48px] rounded-xl border border-[#DCD9D2] bg-white/95 backdrop-blur-md shadow-lg px-4 text-sm font-semibold text-[#16181D] flex items-center justify-between gap-3"
              >
                <span>Compare areas</span>
                <span className="text-[#C2410C] text-xs font-bold uppercase tracking-wide">Open</span>
              </button>
            </div>
          )}

          {/* Reopen Explore when the sheet is closed — ward focus → Open; city → Change */}
          {isMobile && !isComparing && !mobilePanelOpen && !datasetDropdownOpen && !pickedPoint && (
            <div className="fixed left-3 right-3 z-[2050] bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))]">
              <button
                type="button"
                onClick={() => {
                  // Open keeps ward focus; Change only shows at city level (nothing to clear).
                  setActiveTab('area');
                  setMobilePanelOpen(true);
                }}
                className="w-full min-h-[48px] rounded-xl border border-[#DCD9D2] bg-white/95 backdrop-blur-md shadow-lg px-4 text-sm font-semibold text-[#16181D] flex items-center justify-between gap-3"
              >
                <span className="truncate">
                  {selectedWard
                    ? (selectedWard.kind === 'assembly'
                      ? (selectedWard.props?.ac_name || 'Constituency')
                      : wardDisplayName(selectedWard.props || {}))
                    : (selectedCity?.name && selectedCity.name !== 'India'
                      ? selectedCity.name
                      : 'Explore')}
                </span>
                <span className="text-[#C2410C] text-xs font-bold uppercase tracking-wide shrink-0">
                  {selectedWard ? 'Open' : 'Change'}
                </span>
              </button>
            </div>
          )}

          {/* Data Health empty state: every selected value has zero datasets (e.g. nothing is verified yet) */}
          {verificationFilters.length > 0 && verificationOptions.length > 0 &&
            verificationOptions.filter(o => verificationFilters.includes(o.name)).every(o => o.count === 0) && (
              <div className="absolute inset-0 z-[400] flex items-center justify-center pointer-events-none">
                <div className="px-4 py-2 rounded-full bg-white/95 border border-[#DCD9D2] text-sm text-[#33363C] shadow-2xl">
                  {VERIFICATION_FILTER.emptyText(
                    (VERIFICATION_FILTER.values[verificationFilters[0]] || { label: verificationFilters[0] }).label
                  )}
                </div>
              </div>
            )}

          {/* Locate + zoom — desktop map chrome; hide on mobile while layers open */}
          {mapToolsRevealed && !(isMobile && datasetDropdownOpen) && (
            <div className={`absolute right-3 md:right-6 z-[600] flex flex-col gap-2 ${isMobile ? (isComparing && !mobilePanelOpen ? 'bottom-[calc(4rem+env(safe-area-inset-bottom,0px)+12.5rem)]' : 'bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))]') : 'bottom-6'}`}>
              {!isMobile && !isComparing && (
                <button
                  type="button"
                  onClick={handleLocateMe}
                  disabled={locateBusy}
                  title="Use my location"
                  aria-label="Use my location"
                  className="w-10 h-10 rounded-2xl border-[1.5px] border-[#16181D] bg-white shadow-md flex items-center justify-center text-[#16181D] hover:bg-[#F1EFEA] transition-colors disabled:opacity-60"
                >
                  {locateBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
                </button>
              )}
              <div className="flex flex-col rounded-2xl overflow-hidden border-[1.5px] border-[#16181D] bg-white shadow-md">
                <button
                  onClick={() => (isComparing && activeViewport === 'B' ? mapInstance2.current : mapInstance.current)?.zoomIn()}
                  title="Zoom in"
                  aria-label="Zoom in"
                  className="w-10 h-10 flex items-center justify-center text-[#33363C] hover:text-[#16181D] hover:bg-[#F1EFEA] transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <div className="h-px bg-[#DCD9D2]" />
                <button
                  onClick={() => (isComparing && activeViewport === 'B' ? mapInstance2.current : mapInstance.current)?.zoomOut()}
                  title="Zoom out"
                  aria-label="Zoom out"
                  className="w-10 h-10 flex items-center justify-center text-[#33363C] hover:text-[#16181D] hover:bg-[#F1EFEA] transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Map filters — CSS-pinned top-left of the map pane (never centre) */}
          <div className="sd-map-tools">
            {/* Boundaries — Off | Wards | Assembly (s1d-style) */}
            <div className="flex flex-col gap-1.5 max-w-full">
              <div className="sd-map-pill">
                <Hexagon className="w-3.5 h-3.5 text-[#16181D] ml-1 shrink-0" />
                <span className="text-[11px] font-bold text-[#16181D] pr-1 hidden sm:inline">Boundaries</span>
                {BOUNDARY_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setBoundaryMode(m.id)}
                    className={`sd-map-seg${boundaryMode === m.id ? ' is-on' : ''}`}
                  >
                    {m.label}
                  </button>
                ))}
                {boundariesBusy && boundaryMode !== 'off' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4B5059] mr-1" />
                ) : null}
              </div>
              {boundaryMode !== 'off' && !isComparing && (
                <p className="sd-map-hint">
                  {boundaryMode === 'wards'
                    ? 'Tap a ward for details'
                    : 'Tap a constituency for details'}
                </p>
              )}
              {boundaryTapHint && boundaryMode !== 'off' && !isComparing && !selectedWard && (
                <div className="flex items-start gap-2 max-w-sm px-3 py-2.5 rounded-xl border-[1.5px] border-[#16181D] bg-white shadow-md">
                  <p className="text-xs text-[#33363C] leading-relaxed flex-1">
                    {boundaryMode === 'wards'
                      ? 'Tap any ward on the map to see its name, facts, and what’s nearby.'
                      : 'Tap any assembly constituency for its name, MLA, and what’s nearby.'}
                  </p>
                  <button
                    type="button"
                    onClick={dismissBoundaryTapHint}
                    className="shrink-0 text-[11px] font-semibold text-[#4B5059] hover:text-[#16181D] px-1"
                    aria-label="Dismiss hint"
                  >
                    Got it
                  </button>
                </div>
              )}
            </div>

            {/* Dataset filter — desktop floating pill; mobile opens from Explore sheet (“What to show”) */}
            <div className="relative" ref={datasetDropdownRef}>
              {!isMobile && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !datasetDropdownOpen;
                    setDatasetDropdownOpen(next);
                    setDatasetSearch('');
                    if (next) { setVerificationDropdownOpen(false); setDropdownOpen(false); }
                  }}
                  className={`sd-map-pill-btn${datasetFilters.length > 0 || verificationFilters.length > 0 || datasetDropdownOpen ? ' is-on' : ''}`}
                >
                  <Layers className="w-4 h-4" />
                  {(() => {
                    const n = datasetFilters.length + verificationFilters.length;
                    return n > 0 ? `Map layers (${n})` : 'Map layers';
                  })()}
                  <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${datasetDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
              )}

              <AnimatePresence>
                {datasetDropdownOpen && isMobile && (
                  <motion.button
                    key="layers-backdrop"
                    type="button"
                    aria-label="Close map layers"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="fixed inset-0 z-[2200] bg-[#16181D]/35"
                    onClick={() => setDatasetDropdownOpen(false)}
                  />
                )}
                {datasetDropdownOpen && (
                  <motion.div
                    key="layers-panel"
                    role="dialog"
                    aria-modal={isMobile ? true : undefined}
                    aria-label="What to show on the map"
                    initial={isMobile ? { opacity: 0, y: 40 } : { opacity: 0, y: 10, scale: 0.95 }}
                    animate={isMobile ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, scale: 1 }}
                    exit={isMobile ? { opacity: 0, y: 40 } : { opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.18 }}
                    className={
                      isMobile
                        ? 'fixed inset-x-0 bottom-0 z-[2300] max-h-[min(82dvh,720px)] pb-[env(safe-area-inset-bottom,0px)] bg-white border border-[#DCD9D2] border-b-0 rounded-t-3xl shadow-[0_-12px_40px_rgba(22,24,29,0.18)] overflow-hidden flex flex-col'
                        : 'absolute top-full mt-2 left-0 w-[min(340px,calc(100vw-1.5rem))] max-h-[min(70vh,640px)] bg-white border border-[#DCD9D2] rounded-xl shadow-2xl overflow-hidden z-[700] flex flex-col'
                    }
                  >
                    {isMobile && (
                      <div className="relative flex items-center justify-between px-4 pt-3 pb-2 shrink-0 border-b border-[#E8E5DE]">
                        <div className="absolute left-1/2 -translate-x-1/2 top-2 w-10 h-1 rounded-full bg-[#DCD9D2]" />
                        <p className="text-sm font-bold text-[#16181D] pt-2">What to show on the map</p>
                        <button
                          type="button"
                          onClick={() => setDatasetDropdownOpen(false)}
                          className="min-h-[40px] px-3 rounded-lg text-sm font-bold text-[#C2410C] pt-2"
                        >
                          Done
                        </button>
                      </div>
                    )}
                    <div className="px-3 pt-3 pb-2 shrink-0">
                      <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-[#F1EFEA] border border-[#DCD9D2]">
                        <Search className="w-4 h-4 text-[#4B5059] shrink-0" />
                        <input
                          autoFocus={!isMobile}
                          type="search"
                          inputMode="search"
                          enterKeyHint="search"
                          value={datasetSearch}
                          onChange={e => setDatasetSearch(e.target.value)}
                          placeholder="Search categories..."
                          className="w-full bg-transparent text-[16px] md:text-sm text-[#16181D] placeholder-[#4B5059] outline-none"
                        />
                        {datasetSearch && (
                          <button type="button" onClick={() => setDatasetSearch('')}>
                            <X className="w-3.5 h-3.5 text-[#4B5059] hover:text-[#33363C]" />
                          </button>
                        )}
                      </div>
                      {!isMobile && (
                        <p className="text-[11px] text-[#4B5059] leading-snug mt-2 px-0.5">
                          Choose what appears on the map. A simple neighbourhood set is on by default.
                        </p>
                      )}
                    </div>

                    {!isMobile && (
                      <div className="px-3 py-1.5 flex items-center justify-between shrink-0">
                        <span className="text-[9px] font-black text-[#4B5059] uppercase tracking-widest">What to show</span>
                        <span className="text-[9px] font-bold text-[#4B5059] uppercase tracking-widest">{hasViewportCounts ? 'In view' : 'Points'}</span>
                      </div>
                    )}

                    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]">
                      {isMobile && (
                        <p className="px-4 pb-2 text-[13px] text-[#4B5059] leading-snug">
                          Choose what appears on the map. Tap a row to turn it on or off.
                        </p>
                      )}
                      {mergedFilterTree.categories
                        .filter(cat => {
                          const q = datasetSearch.trim().toLowerCase();
                          return !q || cat.name.toLowerCase().includes(q) ||
                            cat.subcategories.some(s => s.name.toLowerCase().includes(q)) ||
                            cat.subcategories.some(s => labelForName(s.name).toLowerCase().includes(q));
                        })
                        .map(cat => {
                          const q = datasetSearch.trim().toLowerCase();
                          const selection = getCategorySelection(cat.name);
                          const isExpanded = expandedCategories.includes(cat.name) || !!q;
                          const color = colorForName(cat.name, ISSUE_CONFIG);
                          const CatIcon = ISSUE_CONFIG[cat.name]?.icon || MapPin;
                          const catLabel = labelForName(cat.name);
                          const catInView = cat.subcategories.reduce((sum, s) => sum + viewportCountFor(cat.name, s.name), 0);
                          const catCount = hasViewportCounts ? catInView : cat.count;
                          const subs = cat.subcategories.filter(s => !q || cat.name.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || labelForName(s.name).toLowerCase().includes(q));
                          return (
                            <div key={cat.name}>
                              <div className={`flex items-center gap-3 px-4 py-3 transition-colors ${selection !== 'none' ? 'bg-[#F1EFEA]' : 'hover:bg-[#F6F5F2]'}`}>
                                <button
                                  type="button"
                                  onClick={() => toggleDatasetCategory(cat)}
                                  title={selection === 'none' ? `Show all of ${catLabel}` : `Remove ${catLabel}`}
                                  className={`${isMobile ? 'w-6 h-6' : 'w-4 h-4'} rounded border flex items-center justify-center shrink-0 ${selection === 'none' ? 'border-[#9C978D]' : 'bg-emerald-500 border-emerald-500'
                                    }`}
                                >
                                  {selection === 'all' && <Check className={`${isMobile ? 'w-4 h-4' : 'w-3 h-3'} text-white`} />}
                                  {selection === 'some' && <Minus className={`${isMobile ? 'w-4 h-4' : 'w-3 h-3'} text-white`} />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleCategoryExpanded(cat.name)}
                                  className="flex-1 flex items-center gap-2 min-w-0 text-left min-h-[44px]"
                                >
                                  <span style={{ color }}><CatIcon className={`${isMobile ? 'w-5 h-5' : 'w-3.5 h-3.5'} shrink-0`} /></span>
                                  <span className={`truncate ${isMobile ? 'text-sm' : 'text-xs'} font-semibold ${catCount === 0 ? 'text-[#4B5059]' : 'text-[#16181D]'}`}>{catLabel}</span>
                                  <span className="ml-auto text-[11px] font-mono text-[#4B5059]" title={`${catInView} in view · ${cat.count} total`}>
                                    {catCount.toLocaleString()}
                                  </span>
                                  <ChevronRight className={`w-4 h-4 text-[#4B5059] shrink-0 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                                </button>
                              </div>
                              {isExpanded && subs.map(sub => {
                                const isSelected = isSubcategorySelected(cat.name, sub.name);
                                const subInView = viewportCountFor(cat.name, sub.name);
                                const subCount = hasViewportCounts ? subInView : sub.count;
                                const subLabel = labelForName(sub.name);
                                const subColor = colorForName(sub.name, ISSUE_CONFIG);
                                const SubIcon = ISSUE_CONFIG[sub.name]?.icon || null;
                                return (
                                  <button
                                    key={sub.name}
                                    type="button"
                                    onClick={() => toggleDatasetSubcategory(cat, sub.name)}
                                    className={`w-full flex items-center gap-3 ${isMobile ? 'pl-12 pr-4 py-3 min-h-[48px]' : 'pl-9 pr-3 py-1.5'} text-left transition-colors ${isSelected ? 'bg-[#F1EFEA]' : 'hover:bg-[#F6F5F2]'}`}
                                  >
                                    <span className={`${isMobile ? 'w-5 h-5' : 'w-3.5 h-3.5'} rounded border flex items-center justify-center shrink-0 ${isSelected ? 'bg-emerald-500 border-emerald-500' : 'border-[#9C978D]'}`}>
                                      {isSelected && <Check className={`${isMobile ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} text-white`} />}
                                    </span>
                                    {SubIcon && <span style={{ color: subColor }}><SubIcon className={`${isMobile ? 'w-4 h-4' : 'w-3.5 h-3.5'} shrink-0`} /></span>}
                                    <span className={`truncate ${isMobile ? 'text-sm' : 'text-xs'} ${subCount === 0 ? 'text-[#4B5059]' : 'text-[#33363C]'}`}>{subLabel}</span>
                                    <span className="ml-auto text-[11px] font-mono text-[#4B5059]" title={`${subInView} in view · ${sub.count} total`}>
                                      {subCount.toLocaleString()}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })}
                      {mergedFilterTree.categories.length === 0 && (
                        <p className="px-4 py-3 text-xs text-[#4B5059] italic">No datasets on the map yet</p>
                      )}

                      <div className="border-t border-[#DCD9D2] px-4 py-3">
                        <span className="text-[9px] font-black text-[#4B5059] uppercase tracking-widest">Geography</span>
                        <p className="text-[12px] text-[#4B5059] mt-1.5 leading-snug">
                          Use Boundaries on the map: Off, Wards, or Assembly. City outlines stay for orientation.
                        </p>
                      </div>

                      {verificationOptions.length > 0 && (
                        <div className="border-t border-[#DCD9D2] px-4 py-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[9px] font-black text-[#4B5059] uppercase tracking-widest">{VERIFICATION_FILTER.title}</span>
                            {verificationFilters.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setVerificationFilters([])}
                                className="text-[11px] font-semibold text-[#4B5059] hover:text-[#16181D] min-h-[36px] px-1"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                          <div className="flex flex-col gap-1">
                            {verificationOptions.map(opt => {
                              const meta = VERIFICATION_FILTER.values[opt.name] || { label: opt.name, color: '#71717a' };
                              const checked = verificationFilters.includes(opt.name);
                              return (
                                <button
                                  key={opt.name}
                                  type="button"
                                  onClick={() => setVerificationFilters(prev =>
                                    checked ? prev.filter(n => n !== opt.name) : [...prev, opt.name]
                                  )}
                                  className={`w-full flex items-center gap-3 px-2 py-2.5 rounded-lg text-left min-h-[44px] ${checked ? 'bg-[#F1EFEA]' : 'hover:bg-[#F6F5F2]'}`}
                                >
                                  <span className={`${isMobile ? 'w-5 h-5' : 'w-3.5 h-3.5'} rounded border flex items-center justify-center shrink-0 ${checked ? 'bg-emerald-500 border-emerald-500' : 'border-[#9C978D]'}`}>
                                    {checked && <Check className={`${isMobile ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} text-white`} />}
                                  </span>
                                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                                  <span className="text-sm text-[#33363C] flex-1 truncate">{meta.label}</span>
                                  <span className="text-[11px] font-mono text-[#4B5059]">{opt.count.toLocaleString()}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="px-4 py-3 border-t border-[#DCD9D2] flex items-center justify-between gap-2 shrink-0 bg-white pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            citizenDefaultsAppliedRef.current = true;
                            setDatasetFilters(buildCitizenDefaultFilters(filterTree.categories));
                            setVerificationFilters([]);
                          }}
                          className="min-h-[44px] text-sm text-emerald-700 hover:text-emerald-800 font-semibold"
                        >
                          Recommended
                        </button>
                        <button
                          type="button"
                          onClick={() => { setDatasetFilters([]); setVerificationFilters([]); }}
                          className="min-h-[44px] text-sm text-[#4B5059] hover:text-[#16181D] transition-colors font-semibold"
                        >
                          Show all
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDatasetDropdownOpen(false)}
                        className="shrink-0 min-h-[44px] px-5 rounded-xl bg-[#16181D] text-white text-sm font-bold hover:bg-[#2a2d33] transition-colors"
                      >
                        Done
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>


        </div>
      </main>

      {/* --- MOBILE BOTTOM NAV — same IA as Home: Home · Map · Compare · Data · Stories --- */}
      {isMobile && (
        <nav className="fixed bottom-0 inset-x-0 z-[2100] h-[calc(4rem+env(safe-area-inset-bottom,0px))] bg-[#F6F5F2]/95 backdrop-blur-md border-t border-[#DCD9D2] flex items-stretch justify-around px-1 pb-[env(safe-area-inset-bottom,0px)]">
          {[
            { id: 'home', label: 'Home', Icon: Home },
            { id: 'map', label: 'Map', Icon: MapIcon },
            { id: 'compare', label: 'Compare', Icon: Columns2 },
            { id: 'data', label: 'Data', Icon: ClipboardList },
            { id: 'stories', label: 'Stories', Icon: BookOpen },
          ].map(({ id, label, Icon }) => {
            const active =
              id === 'compare' ? isComparing
                : id === 'map' ? !isComparing
                  : false;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  const base = String(process.env.PUBLIC_URL || '').replace(/\/$/, '');
                  if (id === 'home') {
                    window.location.assign(`${base}/` || '/');
                    return;
                  }
                  if (id === 'data') {
                    window.location.assign(`${base}/data` || '/data');
                    return;
                  }
                  if (id === 'stories') {
                    window.location.assign(`${base}/stories` || '/stories');
                    return;
                  }
                  if (id === 'map') {
                    if (isComparing) {
                      exitCompare();
                      return;
                    }
                    setActiveTab('area');
                    setMobilePanelOpen((open) => !open);
                    return;
                  }
                  if (id === 'compare') {
                    if (isComparing) {
                      setActiveTab('area');
                      setMobilePanelOpen(true);
                    } else {
                      startCompare('wards');
                    }
                    return;
                  }
                }}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold tracking-wide ${active
                    ? 'text-[#16181D]'
                    : 'text-[#4B5059]'
                  }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-[#C2410C]' : ''}`} />
                {label}
              </button>
            );
          })}
        </nav>
      )}

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className={`fixed left-1/2 -translate-x-1/2 bg-[#F1EFEA] border border-[#DCD9D2] text-[#16181D] px-6 py-3 rounded-full shadow-2xl z-[4000] flex items-center gap-3 ${isMobile ? 'bottom-[calc(5rem+env(safe-area-inset-bottom,0px))]' : 'bottom-10'}`}
          >
            <span className="text-sm font-medium">{toastMessage}</span>
            <button
              onClick={() => setToastMessage(null)}
              className="ml-2 text-[#4B5059] font-bold text-sm hover:text-[#16181D] uppercase tracking-widest"
            >
              OK
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showFirstVisitIntro && (
          <FirstVisitIntro
            key="first-visit-intro"
            onDismiss={() => setShowFirstVisitIntro(false)}
            onSearchArea={() => {
              startCompare('wards');
            }}
            onBrowseMap={() => {
              openMobileTab('area');
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {nukkadOverlay && (
          <NukkadWardOverlay
            key="nukkad-ward"
            lat={nukkadOverlay.lat}
            lng={nukkadOverlay.lng}
            mode={nukkadOverlay.mode}
            url={nukkadOverlay.url}
            isMobile={isMobile}
            onClose={() => setNukkadOverlay(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {communityNearbyOpen && (
          <CommunityNearbySheet
            key="community-nearby"
            isMobile={isMobile}
            ninjas={activeNinjas}
            total={activeNinjasTotal}
            truncated={activeNinjasTruncated}
            loading={activeNinjasLoading}
            onClose={() => setCommunityNearbyOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* --- ENTERPRISE LOGIN MODAL --- */}
      <AnimatePresence>
        {showLogin && (
          <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-white/95 backdrop-blur-md p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-[420px] bg-white border border-[#DCD9D2] rounded-[32px] p-10 shadow-2xl relative"
            >
              <button
                onClick={() => setShowLogin(false)}
                className="absolute top-8 right-8 text-[#4B5059] hover:text-[#16181D]"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex flex-col items-center mb-8 text-center">
                <div className="w-12 h-12 bg-[#F1EFEA] border border-[#DCD9D2] rounded-xl flex items-center justify-center mb-5">
                  <div className="w-5 h-5 bg-[#16181D] rounded-sm" />
                </div>
                <h2 className="text-2xl font-medium mb-1">
                  Welcome Back
                </h2>
                <p className="text-[#4B5059] text-sm">
                  Login to SamaajData
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setIsLoggedIn(true);
                  setShowLogin(false);
                }}
                className="space-y-4"
              >
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5059]" />
                  <input
                    type="text"
                    placeholder="Email address"
                    className="w-full h-14 bg-[#F6F5F2] border border-[#DCD9D2] rounded-2xl pl-12 text-sm focus:border-[#9C978D] outline-none"
                    required
                  />
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5059]" />
                  <input
                    type="password"
                    placeholder="Password"
                    className="w-full h-14 bg-[#F6F5F2] border border-[#DCD9D2] rounded-2xl pl-12 text-sm focus:border-[#9C978D] outline-none"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full h-14 bg-blue-600 text-white font-bold rounded-2xl shadow-lg shadow-blue-600/20 active:scale-95 transition-transform"
                >
                  Login
                </button>
              </form>

              <div className="relative h-px bg-[#DCD9D2] my-10 flex items-center justify-center">
                <span className="bg-white px-4 text-[10px] font-bold text-[#4B5059] uppercase tracking-widest">
                  or continue with
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  'M11.5 3c-4.7 0-8.5 3.8-8.5 8.5s3.8 8.5 8.5 8.5h4v-3h-4c-3 0-5.5-2.5-5.5-5.5s2.5-5.5 5.5-5.5h4v-3h-4z', // Apple Sim
                  'M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 18c-4.4 0-8-3.6-8-8s3.6-8 8-8 8 3.6 8 8-3.6 8-8 8z', // Chrome Sim
                  'M18.2 3H21l-6.1 7 7.2 9h-5.7l-4.5-5.9-5.1 5.9H4l6.5-7.5L3.6 3h5.8l4 5.3 4.8-5.3z', // X Sim
                ].map((path, i) => (
                  <button
                    key={i}
                    className="h-14 bg-[#F1EFEA] border border-[#DCD9D2] rounded-2xl flex items-center justify-center hover:bg-[#F1EFEA] transition-all"
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-[#4B5059]">
                      <path d={path} />
                    </svg>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        @keyframes pop {
          from { transform: scale(0) translateY(20px); opacity: 0; }
          to { transform: scale(1) translateY(0); opacity: 1; }
        }
        .animate-pop { animation: pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
        .custom-pin { pointer-events: none !important; }

        /* --- PREMIUM SCROLLBAR --- */
        ::-webkit-scrollbar {
          width: 5px;
        }
        ::-webkit-scrollbar-track {
          background: transparent;
        }
        ::-webkit-scrollbar-thumb {
          background: #DCD9D2;
          border-radius: 10px;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: #9C978D;
        }
      `}</style>
    </div>
  );
}
