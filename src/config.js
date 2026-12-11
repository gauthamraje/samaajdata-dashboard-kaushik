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
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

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

export default API_BASE;
