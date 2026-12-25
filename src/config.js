/**
 * SamaajData — Centralized API Configuration
 *
 * In local development: points to localhost:5000 (your Docker backend)
 * In production (GitHub Pages / Vercel): reads REACT_APP_API_URL from .env.production
 *
 * To set production URL: create a .env.production file in the react root:
 *   REACT_APP_API_URL=https://your-railway-backend.up.railway.app
 *
 * AGENTS.md Rule: ALWAYS use /api/point/:dp_id for marker clicks — NEVER /get_details
 */
function resolveApiBase() {
  // On samaajdata.org nginx proxies /api to the maps backend — prefer same-origin.
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '';
    if (host === 'samaajdata.org' || host === 'www.samaajdata.org' || host === 'dev.samaajdata.org') {
      return '';
    }
  }
  return process.env.REACT_APP_API_URL || 'http://localhost:5000';
}

const API_BASE = resolveApiBase();

// Visitor-facing connector URL. Prefer env; fall back by NODE_ENV so
// local `npm start` never points visitors at production by accident,
// and production builds never fall back to the dev host.
export const MCP_URL =
  process.env.REACT_APP_MCP_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://samaajdata.org/mcp'
    : 'https://dev.samaajdata.org/mcp');

// Opens Claude with the SamaajData connector form pre-filled.
export const CLAUDE_ADD_URL =
  process.env.REACT_APP_CLAUDE_ADD_URL ||
  `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=SamaajData&connectorUrl=${encodeURIComponent(MCP_URL)}`;

// Opens a new Claude chat with the question pre-filled (nudges use of SamaajData).
export function claudeAskUrl(question) {
  const prompt = `Using SamaajData: ${question}`;
  return `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;
}

// Nukkad ward page — uses `long` (not lng) to match their query API.
export const NUKKAD_WARD_BASE =
  process.env.REACT_APP_NUKKAD_WARD_URL || 'https://nukkad.s1d.me/ward';

export function nukkadWardUrl(lat, lng) {
  const params = new URLSearchParams({
    lat: String(lat),
    long: String(lng),
  });
  return `${NUKKAD_WARD_BASE}?${params.toString()}`;
}

export function nukkadWardApiUrl(lat, lng) {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
  });
  return `${API_BASE}/api/nukkad/ward?${params.toString()}`;
}

export function nukkadSearchApiUrl(query, limit = 5) {
  const params = new URLSearchParams({
    q: String(query),
    limit: String(limit),
  });
  return `${API_BASE}/api/nukkad/search?${params.toString()}`;
}

export const OAQ_BASE_URL = 'https://oaq.notf.in';
export const OAQ_DOCS_URL = 'https://oaq.notf.in/documentation/api';

export function oaqWardApiUrl({ lat, lng, bbox } = {}) {
  const params = new URLSearchParams();
  if (Number.isFinite(lat)) params.set('lat', String(lat));
  if (Number.isFinite(lng)) params.set('lng', String(lng));
  if (bbox && Number.isFinite(bbox.west) && Number.isFinite(bbox.south) && Number.isFinite(bbox.east) && Number.isFinite(bbox.north)) {
    params.set('west', String(bbox.west));
    params.set('south', String(bbox.south));
    params.set('east', String(bbox.east));
    params.set('north', String(bbox.north));
  }
  return `${API_BASE}/api/oaq/ward?${params.toString()}`;
}

export function oaqProvidersApiUrl() {
  return `${API_BASE}/api/oaq/providers`;
}

export function oaqStationsApiUrl() {
  return `${API_BASE}/api/oaq/stations`;
}

export default API_BASE;
