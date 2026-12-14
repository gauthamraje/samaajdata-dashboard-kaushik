import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { School, Hospital, AlertTriangle, Lightbulb, MapPin, Columns2, ChevronUp, X, Search, Loader2 } from 'lucide-react';

const fmt = (n) => {
  if (n === null || n === undefined) return '—';
  if (n === 0) return '0';
  if (n >= 10_000) return `${Math.round(n / 1_000)}K`;
  return Number(n).toLocaleString();
};

const metricValue = (m) => {
  if (!m || m.available === false) return null;
  return m.value;
};

const ROWS = [
  { key: 'schools', label: 'Schools', icon: School, path: 'schools_operational' },
  { key: 'phcs', label: 'PHCs', icon: Hospital, path: 'phcs' },
  { key: 'potholes', label: 'Potholes', icon: AlertTriangle, path: 'potholes' },
  { key: 'lights', label: 'Lights out', icon: Lightbulb, path: 'lights_not_working' },
  { key: 'garbage', label: 'Garbage', icon: MapPin, path: 'blackspots' },
];

/** Locality search for one compare pane — 16px text avoids iOS focus zoom. */
function CompareAreaSearch({ region, panToRegion, mapCenter }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const searchTimeoutRef = useRef(null);
  const reverseGeoTimeoutRef = useRef(null);
  const isFocusedRef = useRef(false);
  useEffect(() => { isFocusedRef.current = isFocused; }, [isFocused]);

  useEffect(() => {
    if (!mapCenter) return;
    if (reverseGeoTimeoutRef.current) clearTimeout(reverseGeoTimeoutRef.current);
    reverseGeoTimeoutRef.current = setTimeout(async () => {
      if (isFocusedRef.current) return;
      setIsSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${mapCenter.lat}&lon=${mapCenter.lng}`
        );
        const data = await res.json();
        if (data?.display_name) {
          const parts = data.display_name.split(',');
          setQuery(parts.slice(0, 2).join(', ').trim());
        }
      } catch {
        /* keep previous */
      } finally {
        setIsSearching(false);
      }
    }, 600);
    return () => { if (reverseGeoTimeoutRef.current) clearTimeout(reverseGeoTimeoutRef.current); };
  }, [mapCenter]);

  const handleInput = (e) => {
    const val = e.target.value;
    setQuery(val);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (val.length > 2) {
      setIsSearching(true);
      setShowDropdown(true);
      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(val)}&limit=5`
          );
          const data = await res.json();
          setResults(data || []);
        } catch (err) {
          console.error('Geocoding failed', err);
        } finally {
          setIsSearching(false);
        }
      }, 500);
    } else {
      setResults([]);
      setShowDropdown(false);
      setIsSearching(false);
    }
  };

  const handleSelect = (result) => {
    const lat = parseFloat(result.lat);
    const lon = parseFloat(result.lon);
    setQuery(result.display_name.split(',')[0].trim());
    setResults([]);
    setShowDropdown(false);
    panToRegion?.(lat, lon, region);
  };

  return (
    <div className="relative">
      <div className="relative">
        <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${region === 'A' ? 'text-blue-400' : 'text-purple-400'}`} />
        <input
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          value={query}
          onChange={handleInput}
          onFocus={() => { setIsFocused(true); if (results.length > 0) setShowDropdown(true); }}
          onBlur={() => { setIsFocused(false); setTimeout(() => setShowDropdown(false), 200); }}
          placeholder={`Search Area ${region}…`}
          className="w-full min-h-[44px] rounded-xl bg-black/40 border border-zinc-700 pl-10 pr-10 text-base text-white outline-none focus:border-zinc-500 placeholder:text-zinc-500"
          style={{ fontSize: 16 }}
        />
        {isSearching && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 animate-spin" strokeWidth={3} />
        )}
      </div>
      <AnimatePresence>
        {showDropdown && results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="absolute left-0 right-0 bottom-full mb-2 bg-[#121212] border border-zinc-700 rounded-xl shadow-2xl overflow-hidden max-h-40 overflow-y-auto z-[50]"
          >
            {results.map((res, idx) => (
              <button
                key={idx}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(res);
                }}
                className="w-full text-left px-3 py-2.5 hover:bg-zinc-800/60 border-b border-zinc-800/50 last:border-0"
              >
                <span className="block text-sm font-medium text-zinc-200 truncate">{res.display_name.split(',')[0]}</span>
                <span className="block text-[11px] text-zinc-500 truncate">{res.display_name.split(',').slice(1).join(',')}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Mobile compare: half-sheet by default (map still visible), collapse to handle, expand to full scorecard.
 */
export default function CompareMobileSheet({
  activeViewport = 'A',
  onSelectViewport,
  onOpenFullScorecard,
  onExit,
  regionAData,
  regionBData,
  panToRegion,
  mapCenters,
  initialMode = 'half',
}) {
  const [mode, setMode] = useState(initialMode); // 'handle' | 'half'
  const mA = regionAData?.compareMetrics?.metrics || {};
  const mB = regionBData?.compareMetrics?.metrics || {};
  const loading = Boolean(regionAData?.compareLoading || regionBData?.compareLoading);

  // Sit above mobile bottom nav (h-16) + home indicator — same clearance as other mobile chrome
  const aboveNav = 'fixed inset-x-0 z-[2050] bottom-[calc(4rem+env(safe-area-inset-bottom,0px))]';

  if (mode === 'handle') {
    return (
      <div className={`${aboveNav} px-3 pb-2 pointer-events-none flex gap-2`}>
        <button
          type="button"
          onClick={() => setMode('half')}
          className="pointer-events-auto flex-1 flex items-center justify-between gap-3 rounded-2xl border border-zinc-600 bg-[#0A0A0A]/95 backdrop-blur-md shadow-2xl px-4 min-h-[48px] active:scale-[0.99] transition-transform"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Columns2 className="w-4 h-4 text-zinc-300 shrink-0" />
            <span className="text-sm font-semibold text-white truncate">Compare</span>
            <span className={`text-[11px] font-bold ${activeViewport === 'A' ? 'text-blue-400' : 'text-purple-400'}`}>
              · Area {activeViewport}
            </span>
          </div>
          <ChevronUp className="w-4 h-4 text-zinc-400 shrink-0" />
        </button>
        <button
          type="button"
          onClick={onExit}
          className="pointer-events-auto shrink-0 min-h-[48px] px-3 rounded-2xl border border-zinc-600 bg-[#0A0A0A]/95 text-[11px] font-semibold text-zinc-300 hover:text-white"
        >
          Done
        </button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className={`${aboveNav} pointer-events-none`}
    >
      <div className="pointer-events-auto mx-0 rounded-t-3xl border border-zinc-700 bg-[#121212]/98 backdrop-blur-md shadow-[0_-12px_40px_rgba(0,0,0,0.55)] max-h-[min(52dvh,440px)] flex flex-col overflow-hidden">
        <div className="flex justify-center pt-2 pb-1 shrink-0">
          <button
            type="button"
            aria-label="Collapse compare sheet"
            onClick={() => setMode('handle')}
            className="w-10 h-1 rounded-full bg-zinc-600"
          />
        </div>

        <div className="px-4 pb-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Columns2 className="w-4 h-4 text-zinc-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white leading-tight">Compare two areas</p>
              <p className="text-[10px] text-zinc-500 truncate">
                {loading ? 'Updating scores…' : 'Search a locality or pan the map'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMode('handle')}
            aria-label="Minimize compare"
            className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pb-2 flex items-center gap-2 shrink-0">
          <div className="flex flex-1 items-center rounded-full border border-zinc-700 bg-black/50 p-1">
            <button
              type="button"
              onClick={() => onSelectViewport?.('A')}
              className={`flex-1 px-3 py-2 rounded-full text-[12px] font-bold transition-colors ${
                activeViewport === 'A' ? 'bg-blue-500 text-white' : 'text-zinc-400'
              }`}
            >
              Area A
            </button>
            <button
              type="button"
              onClick={() => onSelectViewport?.('B')}
              className={`flex-1 px-3 py-2 rounded-full text-[12px] font-bold transition-colors ${
                activeViewport === 'B' ? 'bg-purple-500 text-white' : 'text-zinc-400'
              }`}
            >
              Area B
            </button>
          </div>
        </div>

        <div className="px-4 pb-2 shrink-0">
          <CompareAreaSearch
            key={activeViewport}
            region={activeViewport}
            panToRegion={panToRegion}
            mapCenter={mapCenters?.[activeViewport] || null}
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-3 [&::-webkit-scrollbar]:hidden">
          <div className="flex flex-col gap-2">
            {ROWS.map(({ key, label, icon: Icon, path }) => {
              const a = metricValue(mA[path]);
              const b = metricValue(mB[path]);
              return (
                <div
                  key={key}
                  className="flex items-center gap-3 rounded-xl bg-zinc-900/70 border border-zinc-800 px-3 py-2.5"
                >
                  <Icon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span className="text-[11px] font-medium text-zinc-300 flex-1 truncate">{label}</span>
                  <span className="text-sm font-mono font-semibold text-blue-400 w-10 text-right tabular-nums">
                    {a == null ? '—' : fmt(a)}
                  </span>
                  <span className="text-sm font-mono font-semibold text-purple-400 w-10 text-right tabular-nums">
                    {b == null ? '—' : fmt(b)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="shrink-0 px-4 py-3 border-t border-zinc-800 flex flex-col gap-2 bg-[#121212]">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('handle')}
              className="min-h-[44px] px-3 rounded-xl border border-zinc-700 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
            >
              Minimize
            </button>
            <button
              type="button"
              onClick={onOpenFullScorecard}
              className="flex-1 min-h-[44px] rounded-xl bg-white text-zinc-900 text-sm font-bold hover:bg-zinc-200"
            >
              Full scorecard
            </button>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="w-full min-h-[40px] rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-800/80"
          >
            Done comparing
          </button>
        </div>
      </div>
    </motion.div>
  );
}
