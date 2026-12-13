import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, CheckCircle2, Sparkles, ArrowLeft, ChevronDown, Search, Loader2, User, Zap, Check, ChevronRight, MapPin } from 'lucide-react';
import AreaComparison from './AreaComparison';
import API_BASE from '../config';

// Google-tier smart number formatter — preserves granularity below 10K
const formatMetric = (n) => {
  if (!n || n === 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${Math.round(n / 1_000)}K`;
  return n.toLocaleString();
};

const PLACE_CATEGORIES = new Set([
  'Climate', 'Public Infra', 'Public Infrastructure', 'Infrastructure',
  'Water', 'Education', 'Health', 'Health & Wellness',
]);
const PLACE_TYPES = new Set(['Trees', 'Toilets', 'Water', 'Health', 'Schools', 'School']);

const isPlaceBucket = (category, type) => {
  if (PLACE_CATEGORIES.has(category)) return true;
  if (PLACE_TYPES.has(type)) return true;
  return /school|phc|hospital|clinic|toilet|park|library|college|anganwadi/i.test(String(type || ''));
};



const FilterDropdown = ({ label, options, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative flex-1 min-w-[120px]" ref={dropdownRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center justify-between w-full px-3 py-2 rounded-lg transition-colors border ${isOpen ? 'bg-zinc-900 border-zinc-700' : 'bg-zinc-900/50 border-zinc-800/80 hover:bg-zinc-900'}`}
      >
        <div className="flex flex-col items-start overflow-hidden">
          <span className="text-[9px] font-bold tracking-widest text-zinc-500 uppercase">{label}</span>
          <span className="text-xs font-semibold text-zinc-200 truncate w-full text-left">{value}</span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-zinc-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 w-full mt-1.5 bg-[#121212] border border-zinc-800 rounded-lg shadow-2xl overflow-hidden z-[5000] max-h-48 overflow-y-auto [&::-webkit-scrollbar]:hidden"
          >
            {options.map(opt => (
              <button 
                key={opt}
                onClick={() => { onChange(opt); setIsOpen(false); }}
                className="flex items-center justify-between w-full px-3 py-2.5 hover:bg-zinc-800/50 transition-colors text-left"
              >
                <span className={`text-[11px] font-medium truncate pr-2 ${value === opt ? 'text-emerald-400' : 'text-zinc-300'}`}>{opt}</span>
                {value === opt && <Check className="w-3 h-3 text-emerald-500 shrink-0" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const RegionSearchInput = ({ region, panToRegion, getMapCenter, mapCenter }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const searchTimeoutRef = useRef(null);
  const reverseGeoTimeoutRef = useRef(null);
  // Ref so the mapCenter effect can read focus state without stale closure
  const isFocusedRef = useRef(false);
  useEffect(() => { isFocusedRef.current = isFocused; }, [isFocused]);

  // Auto reverse-geocode when the map moves — fires 600ms after pan settles
  useEffect(() => {
    if (!mapCenter) return;
    if (reverseGeoTimeoutRef.current) clearTimeout(reverseGeoTimeoutRef.current);
    reverseGeoTimeoutRef.current = setTimeout(async () => {
      if (isFocusedRef.current) return; // Don't overwrite while user is typing
      setIsSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${mapCenter.lat}&lon=${mapCenter.lng}`
        );
        const data = await res.json();
        if (data && data.display_name) {
          // Show first 2 meaningful parts: "JP Nagar, Bengaluru"
          const parts = data.display_name.split(',');
          setQuery(parts.slice(0, 2).join(', ').trim());
        }
      } catch {
        // Silently fail — keep previous query intact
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
    // Keep showing the place name — never raw coordinates
    setQuery(result.display_name.split(',')[0].trim());
    setResults([]);
    setShowDropdown(false);
    panToRegion(lat, lon, region);
  };

  return (
    <div className="flex flex-col gap-1.5 relative">
      <span className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase">Region {region}</span>
      <div className="relative z-50">
        <input
          type="text"
          value={query}
          onChange={handleInput}
          onFocus={() => { setIsFocused(true); if (results.length > 0) setShowDropdown(true); }}
          onBlur={() => { setIsFocused(false); setTimeout(() => setShowDropdown(false), 200); }}
          placeholder="Search for a neighbourhood, or move the map"
          className="w-full h-10 bg-black/20 border border-zinc-800/80 rounded-lg pl-10 pr-10 text-sm text-white outline-none transition-all focus:border-zinc-600 placeholder:text-zinc-600"
        />
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
        {isSearching && (
          <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 animate-spin" strokeWidth={3} />
        )}
      </div>

      <AnimatePresence>
        {showDropdown && results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className="absolute top-full left-0 right-0 mt-2 bg-[#121212] border border-zinc-800 rounded-lg shadow-2xl overflow-hidden py-1 max-h-48 overflow-y-auto z-[5000] [&::-webkit-scrollbar]:hidden"
          >
            {results.map((res, idx) => (
              <div
                key={idx}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(res);
                }}
                className="px-4 py-2 hover:bg-zinc-800/50 cursor-pointer flex flex-col gap-0.5 border-b border-zinc-800/50 last:border-0 transition-colors"
              >
                <span className="text-[12px] font-medium text-zinc-200 truncate">{res.display_name.split(',')[0]}</span>
                <span className="text-[10px] text-zinc-500 truncate">{res.display_name.split(',').slice(1).join(',')}</span>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function AreaIntelligence({ activeAreaIssues, activeAreaActions = [], activeActionFiltersList = { categories: [], actionTypes: [] }, regionAData, regionBData, impactFilter, setImpactFilter, actionTypeFilter, setActionTypeFilter, ISSUE_CONFIG, setActiveFilters, panToRegion, getMapCenter, getMapBounds, mapCenters, onVerifyIssue, resolvedIssueIds = [], isComparing, setIsComparing, onIssueSelect, onWardInfo }) {
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showImpactFeed, setShowImpactFeed] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState('Safety');
  const [exploredRegion, setExploredRegion] = useState(null);
  const [placesList, setPlacesList] = useState(null); // { type, kind, items, total, truncated, loading, error }

  useEffect(() => {
    if (!isComparing) setExploredRegion(null);
  }, [isComparing]);

  const currentIssues = (isComparing && exploredRegion) ? (exploredRegion === 'A' ? regionAData?.issues || [] : regionBData?.issues || []) : activeAreaIssues;
  const currentActions = (isComparing && exploredRegion) ? (exploredRegion === 'A' ? regionAData?.actions || [] : regionBData?.actions || []) : activeAreaActions;
  const currentFilters = (isComparing && exploredRegion) ? (exploredRegion === 'A' ? regionAData?.filters || { categories: [], actionTypes: [] } : regionBData?.filters || { categories: [], actionTypes: [] }) : activeActionFiltersList;

  const assetsRef = useRef(null);
  const challengesRef = useRef(null);

  const scrollToRef = (ref) => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const openTypeList = async (type) => {
    const bounds = typeof getMapBounds === 'function' ? getMapBounds(exploredRegion === 'B' ? 'B' : 'A') : null;
    if (!bounds) return;
    setPlacesList({ type, items: [], total: 0, truncated: false, loading: true, error: null });
    try {
      const qs = new URLSearchParams({
        west: String(bounds.west),
        south: String(bounds.south),
        east: String(bounds.east),
        north: String(bounds.north),
        type: String(type),
        limit: '40',
      });
      const res = await fetch(`${API_BASE}/api/tiles/bounds/points?${qs}`);
      if (!res.ok) throw new Error('Failed to load places');
      const data = await res.json();
      setPlacesList({
        type,
        items: data.points || [],
        total: data.total || 0,
        truncated: Boolean(data.truncated),
        loading: false,
        error: null,
      });
    } catch (err) {
      setPlacesList({ type, items: [], total: 0, truncated: false, loading: false, error: 'Could not load places in this view.' });
    }
  };

  // ─── Civic Classification Engine ─────────────────────────────────────────
  // Step 1: Get total action count from bounds aggregate
  const actionAggregate = currentIssues.find(issue => issue.subcategory === 'Action' || issue.type === 'Action');
  const totalActionCount = actionAggregate ? actionAggregate.count : currentActions.length;

  // Step 2: Classify actions by civic_class from tileEngine (ASSET / MOMENTUM / CHALLENGE)
  // currentActions is capped at 100 — extrapolate to full viewport count via ratio
  const sampleSize = Math.max(currentActions.length, 1);

  // Step 3: Exclude Actions AND ANY Ninja-type data — Ninja subcategory in DB is 'Solve Ninjas', not 'Ninja'
  const unresolvedAreaIssues = currentIssues.filter(issue =>
    !resolvedIssueIds.includes(issue.id) &&
    issue.subcategory !== 'Action' && issue.type !== 'Action' &&
    !String(issue.type || '').toLowerCase().includes('ninja') &&
    !String(issue.subcategory || '').toLowerCase().includes('ninja')
  );

  const assetsMap = {};
  const challengesMap = {};
  let totalAssets = 0;
  let totalChallenges = 0;

  unresolvedAreaIssues.forEach(issue => {
    const type = issue.subcategory || issue.type || issue.category || 'Unknown';
    const category = issue.category === 'Cluster Aggregate'
        ? (isPlaceBucket('Climate', type) ? 'Climate' : 'Other')
        : (issue.category || 'Other');
    const count = issue.count || 1;

    if (isPlaceBucket(category, type)) {
      assetsMap[type] = (assetsMap[type] || 0) + count;
      totalAssets += count;
    } else {
      challengesMap[type] = (challengesMap[type] || 0) + count;
      totalChallenges += count;
    }
  });

  // Step 4: Inject action contributions per specific type (NOT grouped — show each action type individually)
  // Build per-type sample counts, then extrapolate to full viewport count
  const actionTypeSample = {};
  currentActions.forEach(action => {
    const typeKey = action.actionType || action.intent || 'Civic Action';
    const cls = action.civic_class || 'CHALLENGE';
    if (!actionTypeSample[typeKey]) actionTypeSample[typeKey] = { cls, count: 0 };
    actionTypeSample[typeKey].count++;
  });

  const extrapolationRatio = sampleSize > 0 ? totalActionCount / sampleSize : 0;
  Object.entries(actionTypeSample).forEach(([typeKey, { cls, count }]) => {
    const scaledCount = Math.round(count * extrapolationRatio);
    if (scaledCount === 0) return;
    if (cls === 'ASSET') {
      assetsMap[typeKey] = (assetsMap[typeKey] || 0) + scaledCount;
      totalAssets += scaledCount;
    } else if (cls === 'CHALLENGE') {
      challengesMap[typeKey] = (challengesMap[typeKey] || 0) + scaledCount;
      totalChallenges += scaledCount;
    }
    // MOMENTUM / Community hidden for now
  });

  const sortedAssets = Object.entries(assetsMap).sort((a, b) => b[1] - a[1]);
  const sortedChallenges = Object.entries(challengesMap).sort((a, b) => b[1] - a[1]);



  return (
    <motion.div 
      key="tab-area"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.2 }}
      className="h-full w-full absolute inset-0 overflow-hidden"
    >
      <AnimatePresence mode="wait">
        {(isComparing && !exploredRegion) ? (
          <AreaComparison 
             regionAData={regionAData} 
             regionBData={regionBData} 
             setIsComparing={setIsComparing}
             SearchInputA={<RegionSearchInput region="A" panToRegion={panToRegion} getMapCenter={getMapCenter} mapCenter={mapCenters ? mapCenters.A : null} />}
             SearchInputB={<RegionSearchInput region="B" panToRegion={panToRegion} getMapCenter={getMapCenter} mapCenter={mapCenters ? mapCenters.B : null} />}
             onExplore={(region, filter) => {
               setExploredRegion(region);
               if (filter === 'Action') {
                 setShowImpactFeed(true);
                 setImpactFilter('All Categories');
                 setActionTypeFilter('All Types');
               } else if (filter) {
                 setShowImpactFeed(true);
                 setActiveFilters(prev => prev.includes(filter) ? prev : [...prev, filter]);
                 setImpactFilter(filter);
               }
               if (region === 'A' && mapCenters?.A) panToRegion(mapCenters.A.lat, mapCenters.A.lng, 'A');
               if (region === 'B' && mapCenters?.B) panToRegion(mapCenters.B.lat, mapCenters.B.lng, 'B');
             }}
          />
        ) : placesList ? (
          <motion.div
            key="places-list-view"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.2 }}
            className="p-6 flex flex-col gap-4 h-full overflow-y-auto absolute inset-0 bg-[#0A0A0A] z-40"
          >
            <button
              type="button"
              onClick={() => setPlacesList(null)}
              className="flex items-center gap-2 text-xs font-medium text-zinc-500 hover:text-white transition-colors w-max"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to summary
            </button>

            <div>
              <h2 className="text-xl font-medium text-white tracking-tight mb-1">{placesList.type}</h2>
              <p className="text-sm text-zinc-400">
                {placesList.loading
                  ? 'Loading places in this view…'
                  : placesList.total > 0
                    ? `${placesList.total.toLocaleString()} in this map view${placesList.truncated ? ' · showing first 40' : ''}`
                    : 'Nothing in this map view'}
              </p>
            </div>

            {placesList.loading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 text-zinc-500 animate-spin" />
              </div>
            )}

            {placesList.error && (
              <p className="text-sm text-amber-400/90">{placesList.error}</p>
            )}

            {!placesList.loading && !placesList.error && (
              <div className="flex flex-col gap-2 pb-8">
                {placesList.items.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-zinc-800 text-center">
                    <p className="text-xs text-zinc-500">Zoom or pan the map, then try again.</p>
                  </div>
                ) : (
                  placesList.items.map((place) => (
                    <button
                      type="button"
                      key={place.id}
                      onClick={() => {
                        if (typeof panToRegion === 'function' && place.lat != null && place.lng != null) {
                          panToRegion(place.lat, place.lng, exploredRegion === 'B' ? 'B' : 'A');
                        }
                        if (typeof onIssueSelect === 'function') onIssueSelect(place.id);
                      }}
                      className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-zinc-900/40 border border-zinc-800/80 hover:border-zinc-600 hover:bg-zinc-900/70 transition-colors text-left"
                    >
                      <div className="w-9 h-9 rounded-lg bg-zinc-800/80 flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4 text-zinc-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-zinc-100 truncate">{place.label || placesList.type}</div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          {[place.subcategory, place.category].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-600 shrink-0" />
                    </button>
                  ))
                )}
              </div>
            )}
          </motion.div>
        ) : showImpactFeed ? (
          <motion.div 
            key="impact-feed-view"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.2 }}
            className="p-8 flex flex-col gap-6 h-full overflow-y-auto absolute inset-0 bg-[#0A0A0A] z-40"
          >
            {/* Header / Back Navigation */}
            <div className="flex flex-col gap-6">
              <button 
                onClick={() => {
                  setShowImpactFeed(false);
                  if (exploredRegion) setExploredRegion(null);
                }}
                className="flex items-center gap-2 text-xs font-medium text-zinc-500 hover:text-white transition-colors w-max"
              >
                <ArrowLeft className="w-4 h-4" />
                {exploredRegion ? 'Back to Comparison' : 'Back to Dashboard'}
              </button>
              
              <div>
                <h2 className="text-xl font-medium text-white tracking-tight mb-1">
                  Area Impact Feed
                </h2>
                <p className="text-sm text-zinc-400">
                  Live feed of civic actions in this region.
                </p>
              </div>
            </div>

            {/* Enterprise Dual-Dropdown Filters */}
            <div className="flex gap-4 mt-2 pb-6 border-b border-zinc-800/80 -mx-8 px-8">
               <FilterDropdown 
                 label="Category" 
                 options={['All Categories', ...(currentFilters?.categories || []).sort()]} 
                 value={impactFilter} 
                 onChange={(val) => { 
                   setImpactFilter(val); 
                   setActionTypeFilter('All Types'); 
                 }} 
               />
               <FilterDropdown 
                 label="Action Type" 
                 options={['All Types', ...(currentFilters?.actionTypes || []).sort()]} 
                 value={actionTypeFilter} 
                 onChange={setActionTypeFilter} 
               />
            </div>

            {/* Seamless Enterprise Timeline */}
            <div className="relative mt-0 pb-8 pl-1">
              <div className="absolute top-6 bottom-4 left-[13px] w-px bg-zinc-800/80 z-0"></div>
              
              <div className="flex flex-col">
                {currentActions.filter(a => 
                  (impactFilter === 'All Categories' || (a.category || 'Other').toLowerCase() === impactFilter.toLowerCase()) && 
                  (actionTypeFilter === 'All Types' || (a.actionType || a.intent || 'Other').toLowerCase() === actionTypeFilter.toLowerCase())
                ).slice(0, 20).map((action, index) => (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    key={action.id || index}
                    onClick={() => {
                        if (panToRegion) panToRegion(action.lat, action.lng);
                        if (onIssueSelect && action.id) onIssueSelect(action.id);
                    }}
                    className="relative flex items-start gap-4 group cursor-pointer py-4"
                  >
                     {/* The Timeline Dot */}
                     <div className="relative z-10 w-[26px] h-[26px] rounded-full bg-[#0A0A0A] flex items-center justify-center shrink-0 mt-0.5">
                        <div className="w-[8px] h-[8px] rounded-full bg-zinc-700 transition-colors group-hover:bg-emerald-500 shadow-[0_0_0_1px_rgba(255,255,255,0.05)]"></div>
                     </div>
                     
                     {/* The Content */}
                     <div className="flex-1 flex flex-col pt-0.5">
                        <div className="flex items-center justify-between mb-1.5">
                           <span className="text-[12px] font-bold tracking-wide text-zinc-300 flex items-center gap-2">
                             <User className="w-3.5 h-3.5 text-zinc-500 group-hover:text-emerald-500 transition-colors" />
                             Ninja #{String(action.id || Math.floor(Math.random()*9000)+1000).slice(-4)}
                           </span>
                           <span className={`text-[9px] font-bold tracking-widest px-1.5 py-0.5 rounded uppercase ${action.sentiment === 'Urgent' ? 'text-amber-500 bg-amber-500/10' : action.sentiment === 'Negative' ? 'text-red-500 bg-red-500/10' : 'text-emerald-500 bg-emerald-500/10'}`}>
                              {action.sentiment || 'Positive'}
                           </span>
                        </div>
                        <h4 className="text-[14px] font-medium text-white leading-relaxed mb-1.5 pr-2 group-hover:text-emerald-50 transition-colors">{action.heading || action.headline || action.description || 'Civic Action Recorded'}</h4>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold">
                            {action.category && action.category !== 'Other' ? `${action.category} • ` : ''}
                            {action.actionType || action.intent || 'General Audit'}
                          </span>
                          <span className="text-[10px] text-zinc-600 font-medium">{action.date || 'Recently'}</span>
                        </div>
                        {action.keyTags && action.keyTags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {action.keyTags.map((tag, i) => (
                              <div key={i} className="px-2 py-0.5 rounded text-[9px] font-bold tracking-wide bg-zinc-800/80 text-zinc-400 border border-zinc-700/50">
                                {tag}
                              </div>
                            ))}
                          </div>
                        )}
                     </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        ) : !showLeaderboard ? (
          <motion.div 
            key="dashboard-view"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="p-8 flex flex-col gap-6 h-full overflow-y-auto absolute inset-0 bg-[#0A0A0A]"
          >
            {/* Header Area */}
            <div className="flex flex-col gap-6">
              {exploredRegion && (
                <button 
                  onClick={() => setExploredRegion(null)}
                  className="flex items-center gap-2 text-xs font-medium text-emerald-500 hover:text-emerald-400 transition-colors w-max"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Comparison
                </button>
              )}
              <div>
                <h2 className="text-xl font-medium text-white tracking-tight">
                  This neighbourhood {exploredRegion && <span className="text-zinc-500 font-normal">| {exploredRegion === 'A' ? 'This area' : 'Other area'}</span>}
                </h2>
                <p className="text-sm text-zinc-400 mt-1">
                  What’s in the map view you’re looking at right now
                </p>
              </div>

              {/* Primary Action Button */}
              <button 
                onClick={() => setIsComparing(true)}
                className="w-full h-10 rounded-lg bg-white text-black font-semibold text-sm hover:bg-zinc-200 active:scale-[0.98] transition-all shadow-sm"
              >
                Compare two areas
              </button>
              <p className="text-[11px] text-zinc-500 -mt-3 leading-relaxed">
                Pick this area and another on the map — same metrics, side by side. Exit anytime.
              </p>

              {typeof onWardInfo === 'function' && (
                <button
                  type="button"
                  onClick={onWardInfo}
                  className="w-full min-h-[44px] rounded-lg border-2 border-orange-400 bg-transparent text-zinc-100 font-semibold text-sm hover:bg-orange-400/10 active:scale-[0.98] transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
                >
                  Ward info
                </button>
              )}

              {/* Metric Card — Places / Issues only (Community hidden for now) */}
              <div className="flex flex-col p-5 rounded-[16px] bg-[#121212] border border-[#27272a] shadow-lg">
                <div className="flex items-center justify-between gap-4">
                   <div className="flex flex-col relative group cursor-pointer flex-1" onClick={() => scrollToRef(assetsRef)} title={totalAssets.toLocaleString()}>
                     <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Places</span>
                     <span className="text-2xl font-bold text-white flex items-center gap-1 leading-none tracking-tight">
                        {formatMetric(totalAssets)}
                        <ChevronDown className="w-3.5 h-3.5 text-zinc-600 group-hover:text-white transition-colors" />
                     </span>
                   </div>

                   <div className="w-px h-8 bg-[#27272a]"></div>

                   <div className="flex flex-col relative group cursor-pointer flex-1" onClick={() => scrollToRef(challengesRef)} title={totalChallenges.toLocaleString()}>
                     <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Issues</span>
                     <span className="text-2xl font-bold text-white flex items-center gap-1 leading-none tracking-tight">
                        {formatMetric(totalChallenges)}
                        <ChevronDown className="w-3.5 h-3.5 text-zinc-600 group-hover:text-white transition-colors" />
                     </span>
                   </div>
                </div>
                
                <div className="mt-5 pt-4 border-t border-[#27272a] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                     <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${totalChallenges === 0 ? 'bg-emerald-500' : 'bg-amber-500'}`}></div>
                     <span className={`text-[11px] font-medium tracking-wide truncate ${totalChallenges === 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                       {totalChallenges === 0 ? 'Looks calm in this view' : 'Some issues need attention'}
                     </span>
                  </div>
                  <span className="text-[10px] text-zinc-600 font-bold tracking-widest uppercase shrink-0" title="City rankings coming soon">
                    Rankings · Soon
                  </span>
                </div>
              </div>

            </div>

            <div className="w-full h-px bg-zinc-800/50" />

            {/* Zone: Places */}
            <div className="flex flex-col gap-3 scroll-mt-6" ref={assetsRef}>
              <div className="flex flex-col gap-0.5">
                <h3 className="text-xs font-semibold text-zinc-400">Places in this view</h3>
                <p className="text-[11px] text-zinc-600">Tap a type to open a list — skips hunting clusters on the map.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {sortedAssets.length === 0 ? (
                   <div className="col-span-2 p-4 rounded-xl border border-zinc-800 border-dashed flex items-center justify-center">
                     <p className="text-xs text-zinc-500">No places in this view yet.</p>
                   </div>
                ) : (
                  sortedAssets.map(([type, count], index) => {
                    const config = ISSUE_CONFIG[type] || ISSUE_CONFIG['Public Infra'] || { icon: Target, color: '#71717a' };
                    const IconComp = config.icon;
                    return (
                      <motion.button
                        type="button"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        key={type}
                        onClick={() => openTypeList(type)}
                        className="flex flex-col gap-2 p-3 rounded-xl bg-zinc-900/30 border border-zinc-800/80 hover:border-zinc-600 hover:bg-zinc-900/50 transition-colors text-left"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-md bg-zinc-800/50 flex items-center justify-center">
                            <IconComp className="w-3.5 h-3.5 text-zinc-400" />
                          </div>
                          <span className="text-xs font-medium text-zinc-300 truncate flex-1">{type}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                        </div>
                        <span className="text-xl font-semibold text-zinc-100">{count.toLocaleString()}</span>
                      </motion.button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Zone: Issues */}
            <div className="flex flex-col gap-3 pb-8 scroll-mt-6" ref={challengesRef}>
              <div className="flex flex-col gap-0.5">
                <h3 className="text-xs font-semibold text-zinc-400">Issues in this view</h3>
                <p className="text-[11px] text-zinc-600">Tap a type for a list in this map view.</p>
              </div>
              
              <div className="flex flex-col gap-2">
                {sortedChallenges.length === 0 ? (
                   <div className="w-full p-4 rounded-xl border border-zinc-800 border-dashed flex items-center justify-center">
                     <p className="text-xs text-zinc-500">No issues called out in this view.</p>
                   </div>
                ) : (
                  sortedChallenges.map(([type, count], index) => {
                    const config = ISSUE_CONFIG[type] || ISSUE_CONFIG['Public Infra'] || { icon: Target, color: '#71717a' };
                    const IconComp = config.icon;
                    const percentage = Math.min(100, (count / Math.max(1, totalChallenges)) * 100);
                    
                    return (
                      <button
                        type="button"
                        key={type}
                        onClick={() => openTypeList(type)}
                        className="flex flex-col gap-3 p-3.5 rounded-xl bg-zinc-900/30 border border-zinc-800/80 w-full hover:border-zinc-600 hover:bg-zinc-900/50 transition-colors text-left"
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-red-500/10 flex items-center justify-center shrink-0">
                              <IconComp className="w-4 h-4 text-red-400" />
                            </div>
                            <span className="text-sm font-medium text-zinc-200 truncate">{type}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-base font-semibold text-zinc-100">{count.toLocaleString()}</span>
                            <ChevronRight className="w-4 h-4 text-zinc-600" />
                          </div>
                        </div>
                        <div className="w-full h-1.5 bg-zinc-800/50 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${percentage}%` }}
                            transition={{ duration: 0.8, delay: index * 0.1, ease: "easeOut" }}
                            className="h-full bg-red-500/80 rounded-full"
                          />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

          </motion.div>
        ) : (
          <motion.div 
            key="leaderboard-view"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.2 }}
            className="p-8 flex flex-col gap-6 h-full overflow-y-auto absolute inset-0"
          >
            {/* Header / Back Navigation */}
            <div className="flex flex-col gap-6">
              <button 
                onClick={() => setShowLeaderboard(false)}
                className="flex items-center gap-2 text-xs font-medium text-zinc-500 hover:text-white transition-colors w-max"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Dashboard
              </button>
              
              <div>
                <h2 className="text-xl font-medium text-white tracking-tight mb-1">
                  City Grid Rankings
                </h2>
                <p className="text-sm text-zinc-400">
                  Sector-level civic performance scores.
                </p>
              </div>
            </div>

            {/* In Development Placeholder */}
            <div className="flex-1 flex flex-col items-center justify-center gap-6 pb-12">
              <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                <Target className="w-7 h-7 text-zinc-600" />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold text-zinc-300 mb-2">Rankings In Development</p>
                <p className="text-xs text-zinc-500 max-w-[220px] leading-relaxed">
                  City-wide civic performance ranking engine is being calibrated against real sensor telemetry.
                </p>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-900 border border-zinc-800">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase">Calibrating</span>
              </div>
            </div>

          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
