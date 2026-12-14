/**
 * Nukkad geography overlays for Explore (FE-only static GeoJSON).
 * City outlines + wards / assembly constituencies (s1d-style modes).
 */

export const GEO_BASE = `${process.env.PUBLIC_URL || ''}/geo/nukkad-geography`;

/** Full India framing when Explore opens without ?lat=&lng= (matches citizen screenshot). */
export const INDIA_VIEW = {
  center: [81.8, 22.0],
  zoom: 4.55,
};

/** Prefer fitBounds on load so mainland + NE + islands sit in frame. */
export const INDIA_FIT_BOUNDS = [
  [69.2, 7.8],
  [96.2, 34.6],
];

/**
 * Padding for India fitBounds inside the map pane.
 * Keep modest so India fills the visible map (panel already shrinks the pane).
 */
export const INDIA_FIT_PADDING = 20;

/** Cap so fitBounds can’t zoom out into empty ocean. */
export const INDIA_FIT_MAX_ZOOM = 4.85;

/** Ward / AC detail layers at city-ish zoom */
export const WARD_MIN_ZOOM = 9;

/** Zoom at/under this is treated as national overview for left-panel copy. */
export const OVERVIEW_ZOOM_MAX = 5.5;

/** @typedef {'off'|'wards'|'assembly'} BoundaryMode */

export const BOUNDARY_MODES = [
  { id: 'off', label: 'Off' },
  { id: 'wards', label: 'Wards' },
  { id: 'assembly', label: 'Assembly' },
];

const EMPTY_FC = { type: 'FeatureCollection', features: [] };

const CITY_ID_BY_NAME = {
  india: null,
  bangalore: 'bengaluru',
  bengaluru: 'bengaluru',
  mysuru: 'mysuru',
  mysore: 'mysuru',
  chennai: 'chennai',
  delhi: 'delhi',
  jalandhar: 'jalandhar',
  patiala: 'patiala',
  punjab: null,
};

/** State name on AC features for focus cities (when filtering assembly). */
const STATE_BY_CITY_ID = {
  bengaluru: 'Karnataka',
  mysuru: 'Karnataka',
  chennai: 'Tamil Nadu',
  delhi: 'Delhi',
  jalandhar: 'Punjab',
  patiala: 'Punjab',
};

export function cityIdForLabel(name) {
  if (!name) return null;
  const key = String(name).trim().toLowerCase();
  if (key in CITY_ID_BY_NAME) return CITY_ID_BY_NAME[key];
  return null;
}

let cityOutlinesPromise = null;
let wardsPromise = null;
let assemblyPromise = null;
const wardsByCity = new Map();
const assemblyByState = new Map();
const cityBoundsById = new Map();

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`);
  return res.json();
}

/** Lon/lat bbox for a GeoJSON feature or geometry: { west, south, east, north } or null. */
export function featureBbox(featureOrGeometry) {
  const geometry = featureOrGeometry?.type === 'Feature'
    ? featureOrGeometry.geometry
    : featureOrGeometry?.coordinates != null
      ? featureOrGeometry
      : featureOrGeometry?.geometry;
  const mins = [180, 90];
  const maxs = [-180, -90];
  const walk = (c) => {
    if (!c) return;
    if (typeof c[0] === 'number') {
      mins[0] = Math.min(mins[0], c[0]);
      mins[1] = Math.min(mins[1], c[1]);
      maxs[0] = Math.max(maxs[0], c[0]);
      maxs[1] = Math.max(maxs[1], c[1]);
    } else {
      c.forEach(walk);
    }
  };
  walk(geometry?.coordinates);
  if (mins[0] > maxs[0]) return null;
  return { west: mins[0], south: mins[1], east: maxs[0], north: maxs[1] };
}

export function loadCityOutlines() {
  if (!cityOutlinesPromise) {
    cityOutlinesPromise = fetchJson(`${GEO_BASE}/city_outlines.geojson`)
      .then((data) => {
        (data.features || []).forEach((f) => {
          const id = f?.properties?.city_id;
          const b = featureBbox(f);
          if (id && b) cityBoundsById.set(id, b);
        });
        return data;
      })
      .catch((err) => {
        cityOutlinesPromise = null;
        throw err;
      });
  }
  return cityOutlinesPromise;
}

/**
 * Lon/lat bbox for fitBounds: [[west,south],[east,north]] or null.
 */
export async function getCityBbox(cityId) {
  if (!cityId) return null;
  if (cityBoundsById.has(cityId)) return cityBoundsById.get(cityId);
  await loadCityOutlines();
  return cityBoundsById.get(cityId) || null;
}

export async function getCityFitBounds(cityId) {
  const b = await getCityBbox(cityId);
  if (!b) return null;
  return [[b.west, b.south], [b.east, b.north]];
}

/** Plain city facts from city_outlines (for Data page / summaries). */
export async function getCityOutlineProps(cityId) {
  if (!cityId) return null;
  const data = await loadCityOutlines();
  const feat = (data.features || []).find((f) => f?.properties?.city_id === cityId);
  return feat?.properties || null;
}

function loadAllWards() {
  if (!wardsPromise) {
    wardsPromise = fetchJson(`${GEO_BASE}/wards.geojson`).catch((err) => {
      wardsPromise = null;
      throw err;
    });
  }
  return wardsPromise;
}

export async function loadWardsForCity(cityId) {
  if (!cityId) return EMPTY_FC;
  if (wardsByCity.has(cityId)) return wardsByCity.get(cityId);
  const all = await loadAllWards();
  const features = (all.features || []).filter(
    (f) => f?.properties?.city_id === cityId
  );
  const fc = { type: 'FeatureCollection', features };
  wardsByCity.set(cityId, fc);
  return fc;
}

function loadAllAssembly() {
  if (!assemblyPromise) {
    assemblyPromise = fetchJson(`${GEO_BASE}/assembly_constituencies.geojson`).catch((err) => {
      assemblyPromise = null;
      throw err;
    });
  }
  return assemblyPromise;
}

export async function loadAssemblyForState(stateName) {
  if (!stateName) {
    return loadAllAssembly();
  }
  if (assemblyByState.has(stateName)) return assemblyByState.get(stateName);
  const all = await loadAllAssembly();
  const features = (all.features || []).filter(
    (f) => f?.properties?.state === stateName
  );
  const fc = { type: 'FeatureCollection', features };
  assemblyByState.set(stateName, fc);
  return fc;
}

const CITY_SRC = 'sd-city-outlines';
const WARD_SRC = 'sd-wards';
const AC_SRC = 'sd-assembly';
const CITY_FILL = 'sd-city-fill';
const CITY_LINE = 'sd-city-line';
const WARD_FILL = 'sd-ward-fill';
const WARD_LINE = 'sd-ward-line';
const WARD_LABEL = 'sd-ward-label';
const AC_FILL = 'sd-ac-fill';
const AC_LINE = 'sd-ac-line';
const AC_LABEL = 'sd-ac-label';

export const BOUNDARY_LAYER_IDS = [
  CITY_FILL, CITY_LINE,
  WARD_FILL, WARD_LINE, WARD_LABEL,
  AC_FILL, AC_LINE, AC_LABEL,
];

/** Clickable fill layer ids (Explore boundary tap). */
export const WARD_FILL_LAYER_ID = WARD_FILL;
export const AC_FILL_LAYER_ID = AC_FILL;
export const WARD_SELECTED_SRC = 'sd-ward-selected';
export const WARD_SELECTED_FILL = 'sd-ward-selected-fill';
export const WARD_SELECTED_LINE = 'sd-ward-selected-line';

/**
 * Ray-cast point-in-polygon for GeoJSON Polygon / MultiPolygon (lng, lat).
 */
export function pointInGeometry(lng, lat, geometry) {
  if (!geometry || !geometry.type) return false;
  const ringHit = (ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0];
      const yi = ring[i][1];
      const xj = ring[j][0];
      const yj = ring[j][1];
      const intersect = ((yi > lat) !== (yj > lat))
        && (lng < ((xj - xi) * (lat - yi)) / ((yj - yi) || 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };
  const polyHit = (coords) => {
    if (!coords?.length) return false;
    if (!ringHit(coords[0])) return false;
    for (let h = 1; h < coords.length; h++) {
      if (ringHit(coords[h])) return false; // hole
    }
    return true;
  };
  if (geometry.type === 'Polygon') return polyHit(geometry.coordinates);
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some(polyHit);
  }
  return false;
}

/** Ensure a highlight layer for the selected ward (above ward lines, under clusters). */
export function ensureWardSelectedLayers(map, { beforeId } = {}) {
  if (!map || map.getSource(WARD_SELECTED_SRC)) return;
  map.addSource(WARD_SELECTED_SRC, { type: 'geojson', data: EMPTY_FC });
  const before = beforeId && map.getLayer(beforeId) ? beforeId : undefined;
  map.addLayer({
    id: WARD_SELECTED_FILL,
    type: 'fill',
    source: WARD_SELECTED_SRC,
    paint: { 'fill-color': '#C2410C', 'fill-opacity': 0.12 },
  }, before);
  map.addLayer({
    id: WARD_SELECTED_LINE,
    type: 'line',
    source: WARD_SELECTED_SRC,
    paint: { 'line-color': '#C2410C', 'line-width': 2, 'line-opacity': 0.9 },
  }, before);
}

export function setSelectedWardFeature(map, feature) {
  if (!map?.getSource(WARD_SELECTED_SRC)) return;
  map.getSource(WARD_SELECTED_SRC).setData(
    feature
      ? { type: 'FeatureCollection', features: [feature] }
      : EMPTY_FC
  );
}

/** Compare-wards highlight (A = blue, B = purple). */
export const COMPARE_WARD_SRC = 'sd-compare-wards';
export const COMPARE_WARD_FILL = 'sd-compare-ward-fill';
export const COMPARE_WARD_LINE = 'sd-compare-ward-line';

export function wardDisplayName(props = {}) {
  if (props.locality_label) return String(props.locality_label);
  if (props.ward_name_official) return String(props.ward_name_official);
  if (props.ward_no != null && props.ward_no !== '') return `Ward ${props.ward_no}`;
  return 'Ward';
}

export function ensureCompareWardLayers(map, { beforeId } = {}) {
  if (!map || !map.getStyle?.() || map.getSource(COMPARE_WARD_SRC)) return;
  try {
    if (typeof map.isStyleLoaded === 'function' && !map.isStyleLoaded()) return;
  } catch (_) {
    return;
  }
  try {
    map.addSource(COMPARE_WARD_SRC, { type: 'geojson', data: EMPTY_FC });
    const before = beforeId && map.getLayer(beforeId) ? beforeId : undefined;
    map.addLayer({
      id: COMPARE_WARD_FILL,
      type: 'fill',
      source: COMPARE_WARD_SRC,
      paint: {
        'fill-color': [
          'match', ['get', 'slot'],
          'A', '#3B82F6',
          'B', '#A855F7',
          '#C2410C',
        ],
        'fill-opacity': 0.16,
      },
    }, before);
    map.addLayer({
      id: COMPARE_WARD_LINE,
      type: 'line',
      source: COMPARE_WARD_SRC,
      paint: {
        'line-color': [
          'match', ['get', 'slot'],
          'A', '#2563EB',
          'B', '#9333EA',
          '#C2410C',
        ],
        'line-width': 2.25,
        'line-opacity': 0.95,
      },
    }, before);
  } catch (err) {
    console.error('[SamaajData] Compare ward layers failed', err);
  }
}

export function setCompareWardFeatures(map, featureA, featureB) {
  if (!map?.getSource(COMPARE_WARD_SRC)) return;
  const features = [];
  if (featureA?.geometry) {
    features.push({
      type: 'Feature',
      properties: { ...(featureA.properties || {}), slot: 'A' },
      geometry: featureA.geometry,
    });
  }
  if (featureB?.geometry) {
    features.push({
      type: 'Feature',
      properties: { ...(featureB.properties || {}), slot: 'B' },
      geometry: featureB.geometry,
    });
  }
  map.getSource(COMPARE_WARD_SRC).setData({ type: 'FeatureCollection', features });
}

/**
 * Find a ward feature containing lng/lat.
 * Prefers rendered ward fill under the point, else PIP in preferred city wards.
 */
export async function findWardFeatureAt(lng, lat, { map, preferredCityId } = {}) {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;

  if (map?.getLayer(WARD_FILL)) {
    try {
      const pt = map.project([lng, lat]);
      const hits = map.queryRenderedFeatures(pt, { layers: [WARD_FILL] });
      if (hits?.[0]?.geometry) {
        return {
          type: 'Feature',
          properties: hits[0].properties || {},
          geometry: hits[0].geometry,
        };
      }
    } catch (_) { /* fall through */ }
  }

  let cityId = preferredCityId || null;
  if (!cityId && map) cityId = cityIdAtMapCenter(map);
  if (!cityId) return null;

  try {
    const fc = await loadWardsForCity(cityId);
    const hit = (fc.features || []).find((f) => pointInGeometry(lng, lat, f.geometry));
    if (!hit) return null;
    return {
      type: 'Feature',
      properties: hit.properties || {},
      geometry: hit.geometry,
    };
  } catch (_) {
    return null;
  }
}

export function ensureBoundaryLayers(map, { beforeId } = {}) {
  if (!map || map.getSource(CITY_SRC)) return;

  map.addSource(CITY_SRC, { type: 'geojson', data: EMPTY_FC });
  map.addSource(WARD_SRC, { type: 'geojson', data: EMPTY_FC });
  map.addSource(AC_SRC, { type: 'geojson', data: EMPTY_FC });

  const before = beforeId && map.getLayer(beforeId) ? beforeId : undefined;

  const add = (layer) => map.addLayer(layer, before);

  add({
    id: CITY_FILL,
    type: 'fill',
    source: CITY_SRC,
    paint: { 'fill-color': '#1E3A5F', 'fill-opacity': 0.03 },
    layout: { visibility: 'none' },
  });
  add({
    id: CITY_LINE,
    type: 'line',
    source: CITY_SRC,
    paint: { 'line-color': '#1E3A5F', 'line-width': 1.6, 'line-opacity': 0.7 },
    layout: { visibility: 'none' },
  });
  add({
    id: WARD_FILL,
    type: 'fill',
    source: WARD_SRC,
    paint: { 'fill-color': '#1E3A5F', 'fill-opacity': 0.04 },
    layout: { visibility: 'none' },
  });
  add({
    id: WARD_LINE,
    type: 'line',
    source: WARD_SRC,
    paint: {
      'line-color': '#1E3A5F',
      'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.75, 14, 1.35, 16, 1.75],
      'line-opacity': 0.82,
    },
    layout: { visibility: 'none' },
  });
  add({
    id: WARD_LABEL,
    type: 'symbol',
    source: WARD_SRC,
    minzoom: WARD_MIN_ZOOM,
    layout: {
      'text-field': [
        'coalesce',
        ['get', 'locality_label'],
        ['get', 'ward_name_official'],
        ['get', 'ward_no'],
      ],
      'text-size': 10,
      'text-font': ['Open Sans Regular', 'Arial Unicode MS Regular'],
      'text-max-width': 8,
      'text-padding': 12,
      visibility: 'none',
    },
    paint: {
      'text-color': '#4A5A6A',
      'text-halo-color': '#F6F5F2',
      'text-halo-width': 1.25,
    },
  });
  add({
    id: AC_FILL,
    type: 'fill',
    source: AC_SRC,
    paint: { 'fill-color': '#5B4B8A', 'fill-opacity': 0.03 },
    layout: { visibility: 'none' },
  });
  add({
    id: AC_LINE,
    type: 'line',
    source: AC_SRC,
    paint: {
      'line-color': '#5B4B8A',
      'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 10, 1.0, 14, 1.5],
      'line-opacity': 0.65,
    },
    layout: { visibility: 'none' },
  });
  add({
    id: AC_LABEL,
    type: 'symbol',
    source: AC_SRC,
    minzoom: 8,
    layout: {
      'text-field': ['get', 'ac_name'],
      'text-size': 10,
      'text-font': ['Open Sans Regular', 'Arial Unicode MS Regular'],
      'text-max-width': 10,
      'text-padding': 14,
      visibility: 'none',
    },
    paint: {
      'text-color': '#4A5A6A',
      'text-halo-color': '#F6F5F2',
      'text-halo-width': 1.25,
    },
  });
}

function setVis(map, id, on) {
  if (!map.getLayer(id)) return;
  map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
}

export function cityIdAtMapCenter(map) {
  if (!map?.getLayer(CITY_FILL)) return null;
  try {
    const c = map.getContainer();
    const pt = [c.clientWidth / 2, c.clientHeight / 2];
    const hits = map.queryRenderedFeatures(pt, { layers: [CITY_FILL] });
    return hits[0]?.properties?.city_id || null;
  } catch (_) {
    return null;
  }
}

/**
 * Sync boundary layers. mode: off | wards | assembly
 */
export async function syncBoundaries(map, { mode = 'wards', preferredCityId } = {}) {
  if (!map?.getSource(CITY_SRC)) return { cityId: null };

  const enabled = mode === 'wards' || mode === 'assembly';
  if (!enabled) {
    BOUNDARY_LAYER_IDS.forEach((id) => setVis(map, id, false));
    return { cityId: null };
  }

  try {
    const outlines = await loadCityOutlines();
    if (map.getSource(CITY_SRC)) map.getSource(CITY_SRC).setData(outlines);
  } catch (err) {
    console.error('[SamaajData] City outlines failed', err);
  }

  // Soft city outlines under both modes
  setVis(map, CITY_FILL, true);
  setVis(map, CITY_LINE, true);

  const zoom = map.getZoom();
  const cityId = preferredCityId || cityIdAtMapCenter(map);

  if (mode === 'wards') {
    setVis(map, AC_FILL, false);
    setVis(map, AC_LINE, false);
    setVis(map, AC_LABEL, false);
    if (map.getSource(AC_SRC)) map.getSource(AC_SRC).setData(EMPTY_FC);

    if (zoom < WARD_MIN_ZOOM || !cityId) {
      if (map.getSource(WARD_SRC)) map.getSource(WARD_SRC).setData(EMPTY_FC);
      setVis(map, WARD_FILL, false);
      setVis(map, WARD_LINE, false);
      setVis(map, WARD_LABEL, false);
      return { cityId: cityId || null };
    }
    try {
      const wards = await loadWardsForCity(cityId);
      if (map.getSource(WARD_SRC)) map.getSource(WARD_SRC).setData(wards);
      setVis(map, WARD_FILL, true);
      setVis(map, WARD_LINE, true);
      setVis(map, WARD_LABEL, true);
    } catch (err) {
      console.error('[SamaajData] Wards failed', err);
    }
    return { cityId };
  }

  // assembly
  setVis(map, WARD_FILL, false);
  setVis(map, WARD_LINE, false);
  setVis(map, WARD_LABEL, false);
  if (map.getSource(WARD_SRC)) map.getSource(WARD_SRC).setData(EMPTY_FC);

  try {
    const state = cityId ? STATE_BY_CITY_ID[cityId] : null;
    // At national zoom without a city: show all ACs; with a city: that state only
    const ac = await loadAssemblyForState(zoom < WARD_MIN_ZOOM && !cityId ? null : state);
    if (map.getSource(AC_SRC)) map.getSource(AC_SRC).setData(ac || EMPTY_FC);
    setVis(map, AC_FILL, true);
    setVis(map, AC_LINE, true);
    setVis(map, AC_LABEL, zoom >= 8);
  } catch (err) {
    console.error('[SamaajData] Assembly failed', err);
  }
  return { cityId: cityId || null };
}
