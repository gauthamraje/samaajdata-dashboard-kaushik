import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, CheckCircle2, ArrowLeft, ChevronDown, Search, Loader2, User, Zap, Check, ChevronRight, MapPin, Navigation, Users, Layers } from 'lucide-react';
import { OVERVIEW_ZOOM_MAX } from '../geo/boundaries';

/** Citizen-facing labels for the s1d-style “in this part of the map” list */
const VIEW_TYPE_LABELS = {
  Schools: 'Schools',
  School: 'Schools',
  Facility: 'Health centres',
  Health: 'Health centres',
  Toilets: 'Public toilets',
  Multi: 'Street checks',
  Infrastructure: 'Street checks',
  'Household Audit': 'Household water checks',
  'Water Availability': 'Household water checks',
  'Waste Segregation': 'Waste segregation checks',
  'Waste Audit': 'Waste audits',
  'Water Quality': 'Water quality checks',
  'Drain Audit': 'Drain audits',
  StreetLights: 'Street light checks',
  Trees: 'Trees',
  Rainfall: 'Rainfall',
  'Air Quality': 'Air quality monitors (OAQ)',
  Roads: 'Road checks',
  'Livelihood and Schemes': 'Livelihood & schemes',
  'Water Efficient Zone': 'Water-efficient zones',
};

const citizenTypeLabel = (type, issueConfig = {}) =>
  VIEW_TYPE_LABELS[type] || issueConfig[type]?.label || type;
import AreaComparison from './AreaComparison';
import CitySummaryCard from './CitySummaryCard';
import { NukkadWardFactsGrid, NukkadWardSections, OaqAirQualityCard } from './NukkadWardDetails';
import API_BASE, { oaqStationsApiUrl } from '../config';
import { isPlaceBucket, matchesDatasetFilters } from '../utils/placeIssueBuckets';

// Google-tier smart number formatter — preserves granularity below 10K
const formatMetric = (n) => {
  if (!n || n === 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${Math.round(n / 1_000)}K`;
  return n.toLocaleString();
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
        className={`flex items-center justify-between w-full px-3 py-2 rounded-lg transition-colors border ${isOpen ? 'bg-[#F1EFEA] border-[#DCD9D2]' : 'bg-[#F1EFEA] border-[#E8E5DE] hover:bg-[#F1EFEA]'}`}
      >
        <div className="flex flex-col items-start overflow-hidden">
          <span className="text-[9px] font-bold tracking-widest text-[#4B5059] uppercase">{label}</span>
          <span className="text-xs font-semibold text-[#16181D] truncate w-full text-left">{value}</span>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-[#4B5059] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full left-0 w-full mt-1.5 bg-white border border-[#DCD9D2] rounded-lg shadow-2xl overflow-hidden z-[5000] max-h-48 overflow-y-auto [&::-webkit-scrollbar]:hidden"
          >
            {options.map(opt => (
              <button 
                key={opt}
                onClick={() => { onChange(opt); setIsOpen(false); }}
                className="flex items-center justify-between w-full px-3 py-2.5 hover:bg-[#F1EFEA] transition-colors text-left"
              >
                <span className={`text-[11px] font-medium truncate pr-2 ${value === opt ? 'text-emerald-400' : 'text-[#33363C]'}`}>{opt}</span>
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
      <span className={`text-[10px] font-bold tracking-widest uppercase ${region === 'A' ? 'text-blue-400' : 'text-purple-400'}`}>
        Area {region}
      </span>
      <div className="relative z-50">
        <input
          type="text"
          value={query}
          onChange={handleInput}
          onFocus={() => { setIsFocused(true); if (results.length > 0) setShowDropdown(true); }}
          onBlur={() => { setIsFocused(false); setTimeout(() => setShowDropdown(false), 200); }}
          placeholder="Search for a neighbourhood, or move the map"
          className="w-full min-h-[44px] h-11 bg-[#F6F5F2]/20 border border-[#E8E5DE] rounded-lg pl-10 pr-10 text-base text-[#16181D] outline-none transition-all focus:border-[#9C978D] placeholder:text-[#4B5059]"
          style={{ fontSize: 16 }}
        />
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5059]" />
        {isSearching && (
          <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5059] animate-spin" strokeWidth={3} />
        )}
      </div>

      <AnimatePresence>
        {showDropdown && results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            className="absolute top-full left-0 right-0 mt-2 bg-white border border-[#DCD9D2] rounded-lg shadow-2xl overflow-hidden py-1 max-h-48 overflow-y-auto z-[5000] [&::-webkit-scrollbar]:hidden"
          >
            {results.map((res, idx) => (
              <div
                key={idx}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(res);
                }}
                className="px-4 py-2 hover:bg-[#F1EFEA] cursor-pointer flex flex-col gap-0.5 border-b border-[#E8E5DE] last:border-0 transition-colors"
              >
                <span className="text-[12px] font-medium text-[#16181D] truncate">{res.display_name.split(',')[0]}</span>
                <span className="text-[10px] text-[#4B5059] truncate">{res.display_name.split(',').slice(1).join(',')}</span>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function AreaIntelligence({ activeAreaIssues, activeAreaActions = [], activeActionFiltersList = { categories: [], actionTypes: [] }, regionAData, regionBData, impactFilter, setImpactFilter, actionTypeFilter, setActionTypeFilter, ISSUE_CONFIG, setActiveFilters, panToRegion, getMapCenter, getMapBounds, mapCenters, onVerifyIssue, resolvedIssueIds = [], isComparing, setIsComparing, onStartCompare, compareMode = 'wards', onCompareModeChange, compareWardA = null, compareWardB = null, onClearCompareWard, onLocateCompareWard, onSearchComparePlace, onPickCompareOnMap, locateCompareBusy = false, locateCompareError = '', onIssueSelect, onWardInfo, datasetFilters = [], onBackToMaps, onOpenMapLayers, onSearchExplorePlace, neighbourhoodLabel, mapZoom = 12, selectedCity = null, focusCities = [], onCitySelect, onLocateMe, locateBusy = false, onShowIndia, onOpenActiveCitizens, activeCitizensTotal = 0, activeCitizensLoading = false, citySummary = null, citySummaryOpen = false, onToggleCitySummary, selectedWard = null, onClearSelectedWard, onOpenWardNukkad, onOpenWardActiveCitizens, isMobile = false }) {
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showImpactFeed, setShowImpactFeed] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState('Safety');
  const [exploredRegion, setExploredRegion] = useState(null);
  const [placesList, setPlacesList] = useState(null); // { type, kind, items, total, truncated, loading, error }
  const [exploreQuery, setExploreQuery] = useState('');
  const [openNukkadSection, setOpenNukkadSection] = useState(null);

  useEffect(() => {
    setOpenNukkadSection(null);
  }, [selectedWard?.props?.id, selectedWard?.props?.ward_no]);

  const handleOpenNukkadSection = (sec) => {
    setOpenNukkadSection(sec);
    setTimeout(() => {
      document.getElementById(`nukkad-sec-${sec}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };
  const [exploreSearchBusy, setExploreSearchBusy] = useState(false);
  const [exploreSearchErr, setExploreSearchErr] = useState('');

  useEffect(() => {
    if (!isComparing) setExploredRegion(null);
  }, [isComparing]);

  // Map layers changed — drop a type list that may no longer be selected
  useEffect(() => {
    setPlacesList(null);
  }, [datasetFilters]);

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
      if (type === 'Air Quality') {
        const qs = new URLSearchParams({
          west: String(bounds.west),
          south: String(bounds.south),
          east: String(bounds.east),
          north: String(bounds.north),
        });
        const res = await fetch(`${oaqStationsApiUrl()}?${qs}`);
        if (!res.ok) throw new Error('Failed to load air quality monitors');
        const data = await res.json();
        const features = Array.isArray(data?.features) ? data.features : [];
        const points = features.slice(0, 40).map((f) => {
          const p = f.properties || {};
          const [lng, lat] = f.geometry?.coordinates || [];
          return {
            id: `oaq-${p.id || `${lat}-${lng}`}`,
            label: p.name || 'Air quality monitor',
            subcategory: `AQI ${p.aqi} · ${p.band}`,
            category: p.providerLabel || 'OAQ',
            lat,
            lng,
          };
        });
        setPlacesList({
          type,
          items: points,
          total: features.length,
          truncated: features.length > 40,
          loading: false,
          error: null,
        });
        return;
      }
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
  // Also respect Map layers: empty datasetFilters = Show all
  const unresolvedAreaIssues = currentIssues.filter(issue =>
    !resolvedIssueIds.includes(issue.id) &&
    issue.subcategory !== 'Action' && issue.type !== 'Action' &&
    !String(issue.type || '').toLowerCase().includes('ninja') &&
    !String(issue.subcategory || '').toLowerCase().includes('ninja') &&
    matchesDatasetFilters(issue.category, issue.subcategory || issue.type, datasetFilters)
  );

  const assetsMap = {};
  const challengesMap = {};
  let totalAssets = 0;
  let totalChallenges = 0;

  unresolvedAreaIssues.forEach(issue => {
    const type = issue.subcategory || issue.type || issue.category || 'Unknown';
    const category = issue.category || 'Other';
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

  // Unified “in this part of the map” rows (s1d-style) — all types by count
  const viewTypeRows = Object.entries({ ...assetsMap, ...challengesMap })
    .sort((a, b) => b[1] - a[1]);
  const viewRecordsTotal = totalAssets + totalChallenges;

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
             onBackToMaps={onBackToMaps}
             compareMode={compareMode}
             onCompareModeChange={onCompareModeChange}
             compareWardA={compareWardA}
             compareWardB={compareWardB}
             onClearCompareWard={onClearCompareWard}
             onLocateCompareWard={onLocateCompareWard}
             onSearchComparePlace={onSearchComparePlace}
             onPickCompareOnMap={onPickCompareOnMap}
             locateCompareBusy={locateCompareBusy}
             locateCompareError={locateCompareError}
             onOpenWardNukkad={onOpenWardNukkad}
             focusCities={focusCities}
             selectedCity={selectedCity}
             onCitySelect={onCitySelect}
             onShowIndia={onShowIndia}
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
            className="p-6 flex flex-col gap-4 h-full overflow-y-auto absolute inset-0 bg-[#F6F5F2] z-40"
          >
            <button
              type="button"
              onClick={() => setPlacesList(null)}
              className="flex items-center gap-2 text-xs font-medium text-[#4B5059] hover:text-[#16181D] transition-colors w-max"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to summary
            </button>

            <div>
              <h2 className="text-xl font-medium text-[#16181D] tracking-tight mb-1">{placesList.type}</h2>
              <p className="text-sm text-[#4B5059]">
                {placesList.loading
                  ? 'Loading places in this view…'
                  : placesList.total > 0
                    ? `${placesList.total.toLocaleString()} in this map view${placesList.truncated ? ' · showing first 40' : ''}`
                    : 'Nothing in this map view'}
              </p>
            </div>

            {placesList.loading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 text-[#4B5059] animate-spin" />
              </div>
            )}

            {placesList.error && (
              <p className="text-sm text-amber-400/90">{placesList.error}</p>
            )}

            {!placesList.loading && !placesList.error && (
              <div className="flex flex-col gap-2 pb-8">
                {placesList.items.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-[#DCD9D2] text-center">
                    <p className="text-xs text-[#4B5059]">Zoom or pan the map, then try again.</p>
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
                      className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-[#F1EFEA] border border-[#E8E5DE] hover:border-[#9C978D] hover:bg-[#F1EFEA] transition-colors text-left"
                    >
                      <div className="w-9 h-9 rounded-lg bg-[#F1EFEA] flex items-center justify-center shrink-0">
                        <MapPin className="w-4 h-4 text-[#4B5059]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-[#16181D] truncate">{place.label || placesList.type}</div>
                        <div className="text-[11px] text-[#4B5059] truncate">
                          {[place.subcategory, place.category].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#4B5059] shrink-0" />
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
            className="p-8 flex flex-col gap-6 h-full overflow-y-auto absolute inset-0 bg-[#F6F5F2] z-40"
          >
            {/* Header / Back Navigation */}
            <div className="flex flex-col gap-6">
              <button 
                onClick={() => {
                  setShowImpactFeed(false);
                  if (exploredRegion) setExploredRegion(null);
                }}
                className="flex items-center gap-2 text-xs font-medium text-[#4B5059] hover:text-[#16181D] transition-colors w-max"
              >
                <ArrowLeft className="w-4 h-4" />
                {exploredRegion ? 'Back to Comparison' : 'Back to Dashboard'}
              </button>
              
              <div>
                <h2 className="text-xl font-medium text-[#16181D] tracking-tight mb-1">
                  Area Impact Feed
                </h2>
                <p className="text-sm text-[#4B5059]">
                  Live feed of civic actions in this region.
                </p>
              </div>
            </div>

            {/* Enterprise Dual-Dropdown Filters */}
            <div className="flex gap-4 mt-2 pb-6 border-b border-[#E8E5DE] -mx-8 px-8">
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
              <div className="absolute top-6 bottom-4 left-[13px] w-px bg-[#F1EFEA] z-0"></div>
              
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
                     <div className="relative z-10 w-[26px] h-[26px] rounded-full bg-[#F6F5F2] flex items-center justify-center shrink-0 mt-0.5">
                        <div className="w-[8px] h-[8px] rounded-full bg-[#DCD9D2] transition-colors group-hover:bg-emerald-500 shadow-[0_0_0_1px_rgba(255,255,255,0.05)]"></div>
                     </div>
                     
                     {/* The Content */}
                     <div className="flex-1 flex flex-col pt-0.5">
                        <div className="flex items-center justify-between mb-1.5">
                           <span className="text-[12px] font-bold tracking-wide text-[#33363C] flex items-center gap-2">
                             <User className="w-3.5 h-3.5 text-[#4B5059] group-hover:text-emerald-500 transition-colors" />
                             Ninja #{String(action.id || Math.floor(Math.random()*9000)+1000).slice(-4)}
                           </span>
                           <span className={`text-[9px] font-bold tracking-widest px-1.5 py-0.5 rounded uppercase ${action.sentiment === 'Urgent' ? 'text-amber-500 bg-amber-500/10' : action.sentiment === 'Negative' ? 'text-red-500 bg-red-500/10' : 'text-emerald-500 bg-emerald-500/10'}`}>
                              {action.sentiment || 'Positive'}
                           </span>
                        </div>
                        <h4 className="text-[14px] font-medium text-[#16181D] leading-relaxed mb-1.5 pr-2 group-hover:text-emerald-50 transition-colors">{action.heading || action.headline || action.description || 'Civic Action Recorded'}</h4>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[10px] text-[#4B5059] uppercase tracking-widest font-semibold">
                            {action.category && action.category !== 'Other' ? `${action.category} • ` : ''}
                            {action.actionType || action.intent || 'General Audit'}
                          </span>
                          <span className="text-[10px] text-[#4B5059] font-medium">{action.date || 'Recently'}</span>
                        </div>
                        {action.keyTags && action.keyTags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {action.keyTags.map((tag, i) => (
                              <div key={i} className="px-2 py-0.5 rounded text-[9px] font-bold tracking-wide bg-[#F1EFEA] text-[#4B5059] border border-[#DCD9D2]/50">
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
            className="p-8 flex flex-col gap-6 h-full overflow-y-auto absolute inset-0 bg-[#F6F5F2]"
          >
            {/* Title + city summary first — data list follows; place controls sit below */}
            {!selectedWard && (
              <div className="flex flex-col gap-5">
                {exploredRegion && (
                  <button
                    onClick={() => setExploredRegion(null)}
                    className="flex items-center gap-2 text-xs font-medium text-emerald-500 hover:text-emerald-400 transition-colors w-max"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Comparison
                  </button>
                )}
                {(() => {
                  const isOverview =
                    (selectedCity && selectedCity.name === 'India') ||
                    (Number.isFinite(mapZoom) && mapZoom <= OVERVIEW_ZOOM_MAX);
                  const title = isOverview
                    ? 'India overview'
                    : (neighbourhoodLabel || selectedCity?.name || 'This neighbourhood');
                  const subtitle = isOverview
                    ? 'What’s on the map across the country — pick a city below to go local'
                    : 'What’s in the map view you’re looking at right now';
                  return (
                    <div>
                      <h2 className="text-xl font-medium text-[#16181D] tracking-tight">
                        {title}
                        {exploredRegion && <span className="text-[#4B5059] font-normal"> · {exploredRegion === 'A' ? 'Area A' : 'Area B'}</span>}
                      </h2>
                      <p className="text-sm text-[#4B5059] mt-1 leading-relaxed">{subtitle}</p>
                    </div>
                  );
                })()}
                {citySummary && citySummary.cityName && citySummary.cityName !== 'India' && (
                  <CitySummaryCard
                    cityName={citySummary.cityName}
                    total={citySummary.total}
                    typeCounts={citySummary.typeCounts}
                    loading={citySummary.loading}
                    expanded={citySummaryOpen}
                    onToggle={onToggleCitySummary}
                  />
                )}
              </div>
            )}

            {/* Boundary focus OR s1d-style in-this-view list */}
            {selectedWard ? (
              <div className="flex flex-col gap-4 pb-8 scroll-mt-6" ref={assetsRef}>
                {(() => {
                  const p = selectedWard.props || {};
                  const isAc = selectedWard.kind === 'assembly';
                  const title = isAc
                    ? (p.ac_name || 'Constituency')
                    : (p.locality_label
                      || p.ward_name_official
                      || (p.ward_no != null ? `Ward ${p.ward_no}` : 'Selected ward'));
                  const localities = (() => {
                    let raw = p.localities;
                    if (typeof raw === 'string') {
                      try { raw = JSON.parse(raw); } catch (_) {
                        return raw.split(/[;|]/).map((s) => s.trim()).filter(Boolean);
                      }
                    }
                    return Array.isArray(raw) ? raw.filter(Boolean) : [];
                  })();
                  const detailRows = isAc
                    ? [
                        p.state && ['State', p.state],
                        p.ac_no != null && ['AC no.', String(p.ac_no)],
                        p.pc_name && ['Lok Sabha', p.pc_name],
                        p.mla && ['MLA', [p.mla, p.mla_party].filter(Boolean).join(' · ')],
                        p.mla_election && ['Election', p.mla_election],
                      ].filter(Boolean)
                    : [
                        (p.city || p.state) && ['Place', [p.city, p.state].filter(Boolean).join(', ')],
                        p.ward_no != null && ['Ward no.', String(p.ward_no)],
                        p.ward_name_official && p.locality_label && p.ward_name_official !== p.locality_label
                          && ['Official name', p.ward_name_official],
                        p.ac_name && ['Assembly', p.ac_no != null ? `${p.ac_name} (${p.ac_no})` : p.ac_name],
                        (p.zone || p.corporation) && ['Zone', [p.zone, p.corporation].filter(Boolean).join(' · ')],
                        p.km2 != null && p.km2 !== '' && ['Area', `${Number(p.km2).toLocaleString('en-IN')} km²`],
                        p.pop2011 != null && p.pop2011 !== '' && ['Population (2011)', Number(p.pop2011).toLocaleString('en-IN')],
                        p.body_type && ['Body', p.body_type],
                      ].filter(Boolean);
                  const countsLabel = isAc ? 'In this constituency' : 'In this ward';
                  const countsBlurb = (selectedWard.total || 0) > 0
                    ? `${Number(selectedWard.total).toLocaleString('en-IN')} records nearby (approx — map area around this boundary).`
                    : 'No records in the approximate area yet.';

                  return (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-[#C2410C] mb-1">
                            {isAc ? 'Assembly' : 'Ward'}
                          </p>
                          <h2 className="text-xl font-medium text-[#16181D] tracking-tight leading-snug">
                            {title}
                          </h2>
                          {p.near && !isAc && (
                            <p className="text-[11px] text-[#4B5059] mt-1">Near {p.near}</p>
                          )}
                        </div>
                        {typeof onClearSelectedWard === 'function' && (
                          <button
                            type="button"
                            onClick={onClearSelectedWard}
                            className="shrink-0 text-xs font-semibold text-[#4B5059] hover:text-[#16181D] px-2 py-1"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      {/* Ward facts directly below Name of the Ward */}
                      {!isAc && (
                        <NukkadWardFactsGrid
                          nukkadData={selectedWard.nukkadData}
                          nukkadLoading={selectedWard.nukkadLoading}
                          oaqAir={selectedWard.oaqAir || selectedWard.nukkadData?.oaqAir || null}
                          wardProps={p}
                          onOpenSection={handleOpenNukkadSection}
                        />
                      )}

                      {detailRows.length > 0 && (
                        <dl className="flex flex-col gap-2">
                          <p className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059]">
                            {isAc ? 'Constituency details' : 'Ward details'}
                          </p>
                          {detailRows.map(([label, value]) => (
                            <div key={label} className="flex gap-3 text-sm">
                              <dt className="w-28 shrink-0 text-[#4B5059]">{label}</dt>
                              <dd className="text-[#16181D] font-medium min-w-0 break-words">{value}</dd>
                            </div>
                          ))}
                        </dl>
                      )}

                      {localities.length > 0 && (
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059] mb-1.5">Localities</p>
                          <p className="text-sm text-[#33363C] leading-relaxed">
                            {localities.slice(0, 8).join(' · ')}
                            {localities.length > 8 ? ` · +${localities.length - 8} more` : ''}
                          </p>
                        </div>
                      )}

                      {/* Ward-level / nearby Air Quality from NOTF OAQ (with Nukkad fallback) */}
                      <OaqAirQualityCard
                        oaqAir={selectedWard.oaqAir || selectedWard.nukkadData?.oaqAir || null}
                        nukkadAir={selectedWard.nukkadData?.air || null}
                        loading={selectedWard.oaqLoading}
                      />

                      {/* Inline Nukkad sections (street checks, representatives, schools, services, booths) */}
                      {!isAc && (
                        <NukkadWardSections
                          nukkadData={selectedWard.nukkadData}
                          openSection={openNukkadSection}
                          onToggleSection={(sec) => setOpenNukkadSection((prev) => (prev === sec ? null : sec))}
                        />
                      )}

                      {/* SamaajData records in this ward */}
                      {selectedWard.loading ? (
                        <div className="flex items-center justify-center py-6">
                          <Loader2 className="w-5 h-5 animate-spin text-[#4B5059]" />
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <h3 className="text-sm font-semibold text-[#16181D]">{countsLabel}</h3>
                              <p className="text-xs text-[#4B5059]">{countsBlurb}</p>
                            </div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-semibold shrink-0">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                              SamaajData
                            </span>
                          </div>
                          <div className="flex flex-col" ref={challengesRef}>
                            {Object.entries(selectedWard.typeCounts || {})
                              .sort((a, b) => b[1] - a[1])
                              .map(([type, count], index) => {
                                const config = ISSUE_CONFIG[type] || ISSUE_CONFIG['Public Infra'] || { icon: Target, color: '#71717a' };
                                const IconComp = config.icon;
                                const label = citizenTypeLabel(type, ISSUE_CONFIG);
                                return (
                                  <div
                                    key={type}
                                    className={`w-full flex items-center gap-3 py-2.5 ${
                                      index > 0 ? 'border-t border-[#E8E5DE]' : ''
                                    }`}
                                  >
                                    <div className="w-8 h-8 rounded-lg bg-[#F1EFEA] flex items-center justify-center shrink-0">
                                      <IconComp className="w-4 h-4 text-[#4B5059]" />
                                    </div>
                                    <span className="text-sm font-medium text-[#16181D] truncate flex-1">{label}</span>
                                    <span className="text-sm font-semibold text-[#16181D] tabular-nums shrink-0">
                                      {count.toLocaleString('en-IN')}
                                    </span>
                                  </div>
                                );
                              })}
                          </div>
                        </>
                      )}

                      <div className="flex flex-col gap-2 pt-1">
                        {typeof onOpenWardActiveCitizens === 'function' && (
                          <button
                            type="button"
                            onClick={onOpenWardActiveCitizens}
                            className="w-full min-h-[44px] rounded-lg border border-[#DCD9D2] bg-white text-[#16181D] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F1EFEA] active:scale-[0.98] transition-all"
                          >
                            <Users className="w-4 h-4 text-emerald-600" />
                            {isAc ? 'Active citizens in this constituency' : 'Active citizens in this ward'}
                            <span className="text-[11px] font-bold text-[#4B5059] tabular-nums">
                              {selectedWard.citizensLoading
                                ? '…'
                                : (Number(selectedWard.citizensTotal) || 0) > 0
                                  ? Number(selectedWard.citizensTotal).toLocaleString('en-IN')
                                  : '0'}
                            </span>
                          </button>
                        )}
                        {!selectedWard.citizensLoading
                          && (Number(selectedWard.citizensTotal) || 0) === 0
                          && (
                          <p className="text-[11px] text-[#4B5059] leading-relaxed px-0.5">
                            No active citizens mapped here yet.
                          </p>
                        )}
                        {isAc && p.mla_affidavit && (
                          <a
                            href={p.mla_affidavit}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full min-h-[44px] rounded-lg border border-[#DCD9D2] bg-white text-[#16181D] font-semibold text-sm hover:bg-[#F1EFEA] active:scale-[0.98] transition-all flex items-center justify-center"
                          >
                            MLA affidavit
                          </a>
                        )}
                      </div>

                      <p className="text-[10px] text-[#9C978D] leading-relaxed">
                        SamaajData counts use the boundary’s map box (approx). Nukkad ward data is matched to the ward; air quality is sourced from NOTF OAQ (oaq.notf.in).
                      </p>
                    </>
                  );
                })()}
              </div>
            ) : (
              <div className="flex flex-col gap-3 scroll-mt-6" ref={assetsRef}>
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-semibold text-[#16181D]">In this part of the map</h3>
                  <p className="text-sm text-[#4B5059]">
                    {viewRecordsTotal > 0
                      ? `${viewRecordsTotal.toLocaleString('en-IN')} records in this part of the map.`
                      : 'No records in this part of the map yet.'}
                  </p>
                </div>

                <div className="flex flex-col" ref={challengesRef}>
                  {viewTypeRows.length === 0 ? (
                    <div className="w-full p-4 rounded-xl border border-[#DCD9D2] border-dashed flex items-center justify-center">
                      <p className="text-xs text-[#4B5059]">Pan, zoom, or pick a city below — then check again.</p>
                    </div>
                  ) : (
                    viewTypeRows.map(([type, count], index) => {
                      const config = ISSUE_CONFIG[type] || ISSUE_CONFIG['Public Infra'] || { icon: Target, color: '#71717a' };
                      const IconComp = config.icon;
                      const label = citizenTypeLabel(type, ISSUE_CONFIG);
                      return (
                        <button
                          type="button"
                          key={type}
                          onClick={() => openTypeList(type)}
                          className={`w-full flex items-center gap-3 py-3 text-left hover:bg-[#F1EFEA]/80 transition-colors ${
                            index > 0 ? 'border-t border-[#E8E5DE]' : ''
                          }`}
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#F1EFEA] flex items-center justify-center shrink-0">
                            <IconComp className="w-4 h-4 text-[#4B5059]" />
                          </div>
                          <span className="text-sm font-medium text-[#16181D] truncate flex-1">{label}</span>
                          <span className="text-sm font-semibold text-[#16181D] tabular-nums shrink-0">
                            {count.toLocaleString('en-IN')}
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#9C978D] shrink-0" />
                        </button>
                      );
                    })
                  )}
                </div>
                {(sortedAssets.length > 0 || sortedChallenges.length > 0) && (
                  <p className="text-[10px] text-[#9C978D] leading-relaxed">
                    Tap a row for a list in this view. With Boundaries on, tap a ward or constituency for details.
                  </p>
                )}
              </div>
            )}

            {/* Place selection + standard actions — below map data */}
            {!selectedWard && (
              <div className="flex flex-col gap-5 pb-8">
                <div className="w-full h-px bg-[#E8E5DE]" />
                {(typeof onLocateMe === 'function' || (focusCities && focusCities.length > 0) || typeof onSearchExplorePlace === 'function') && (
                  <div className="flex flex-col gap-2.5">
                    {typeof onSearchExplorePlace === 'function' && (
                      <form
                        className="flex flex-col gap-2"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const q = exploreQuery.trim();
                          if (q.length < 2 || exploreSearchBusy) return;
                          setExploreSearchErr('');
                          setExploreSearchBusy(true);
                          try {
                            const ok = await onSearchExplorePlace(q);
                            if (!ok) setExploreSearchErr('Could not find that place. Try a colony, area or city name.');
                          } finally {
                            setExploreSearchBusy(false);
                          }
                        }}
                      >
                        <label htmlFor="sd-explore-place" className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059]">
                          Find a place
                        </label>
                        <div className="flex gap-2">
                          <div className="relative flex-1 min-w-0">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5059]" aria-hidden />
                            <input
                              id="sd-explore-place"
                              type="search"
                              autoComplete="off"
                              value={exploreQuery}
                              onChange={(e) => setExploreQuery(e.target.value)}
                              placeholder="Colony, area or city"
                              disabled={exploreSearchBusy}
                              className="w-full min-h-[44px] pl-10 pr-3 rounded-lg border border-[#DCD9D2] bg-white text-[16px] text-[#16181D] placeholder:text-[#9C978D] focus:outline-none focus:border-[#9C978D]"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={exploreSearchBusy || exploreQuery.trim().length < 2}
                            className="shrink-0 min-h-[44px] px-4 rounded-lg bg-[#16181D] text-white text-sm font-semibold disabled:opacity-50"
                          >
                            {exploreSearchBusy ? '…' : 'Go'}
                          </button>
                        </div>
                        {exploreSearchErr ? (
                          <p className="text-xs text-[#9A3412] leading-relaxed">{exploreSearchErr}</p>
                        ) : null}
                      </form>
                    )}
                    {typeof onLocateMe === 'function' && (
                      <button
                        type="button"
                        onClick={onLocateMe}
                        disabled={locateBusy}
                        className={
                          isMobile
                            ? 'w-full min-h-[44px] rounded-lg bg-[#C2410C] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#9A3412] active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm'
                            : 'w-full min-h-[44px] rounded-lg border border-[#DCD9D2] bg-white text-[#16181D] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F1EFEA] active:scale-[0.98] transition-all disabled:opacity-60'
                        }
                      >
                        {locateBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Navigation className="w-4 h-4" />
                        )}
                        {locateBusy ? 'Finding you…' : 'Use my location'}
                      </button>
                    )}
                    {focusCities.length > 0 && (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059]">Cities with coverage</span>
                        <div className="flex flex-wrap gap-1.5">
                          {typeof onShowIndia === 'function' && (
                            <button
                              type="button"
                              onClick={onShowIndia}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                                selectedCity?.name === 'India'
                                  ? 'bg-[#16181D] text-white border-[#16181D]'
                                  : 'bg-white text-[#33363C] border-[#DCD9D2] hover:border-[#9C978D]'
                              }`}
                            >
                              India
                            </button>
                          )}
                          {focusCities.map((city) => {
                            const active = selectedCity?.name === city.name;
                            return (
                              <button
                                type="button"
                                key={city.name}
                                onClick={() => onCitySelect?.(city)}
                                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                                  active
                                    ? 'bg-[#16181D] text-white border-[#16181D]'
                                    : 'bg-white text-[#33363C] border-[#DCD9D2] hover:border-[#9C978D]'
                                }`}
                              >
                                {city.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {(() => {
                  const isOverview =
                    (selectedCity && selectedCity.name === 'India') ||
                    (Number.isFinite(mapZoom) && mapZoom <= OVERVIEW_ZOOM_MAX);
                  return (
                    <div className="flex flex-col gap-2">
                      {typeof onOpenMapLayers === 'function' && (
                        <button
                          type="button"
                          onClick={onOpenMapLayers}
                          className="w-full min-h-[44px] rounded-lg border border-[#DCD9D2] bg-white text-[#16181D] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F1EFEA] active:scale-[0.98] transition-all"
                        >
                          <Layers className="w-4 h-4 text-[#C2410C]" />
                          What to show on the map
                          {datasetFilters.length > 0 ? (
                            <span className="text-[11px] font-bold text-[#4B5059] tabular-nums">
                              {datasetFilters.length}
                            </span>
                          ) : null}
                        </button>
                      )}
                      {typeof onOpenActiveCitizens === 'function' && (
                        <button
                          type="button"
                          onClick={onOpenActiveCitizens}
                          className="w-full min-h-[44px] rounded-lg border border-[#DCD9D2] bg-white text-[#16181D] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F1EFEA] active:scale-[0.98] transition-all"
                        >
                          <Users className="w-4 h-4 text-emerald-600" />
                          Active citizens
                          <span className="text-[11px] font-bold text-[#4B5059] tabular-nums">
                            {activeCitizensLoading ? '…' : activeCitizensTotal > 0 ? activeCitizensTotal.toLocaleString('en-IN') : '0'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => (typeof onStartCompare === 'function' ? onStartCompare() : setIsComparing(true))}
                        className="w-full min-h-[44px] rounded-lg border border-[#DCD9D2] bg-white text-[#16181D] font-semibold text-sm hover:bg-[#F1EFEA] active:scale-[0.98] transition-all"
                      >
                        Compare wards
                      </button>
                      {!isOverview && typeof onWardInfo === 'function' && (
                        <button
                          type="button"
                          onClick={onWardInfo}
                          className="w-full min-h-[44px] rounded-lg border border-[#DCD9D2] bg-transparent text-[#16181D] font-semibold text-sm hover:bg-[#F1EFEA] active:scale-[0.98] transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9C978D]"
                        >
                          Ward info
                        </button>
                      )}
                      {!isOverview && (
                        <p className="text-[11px] text-[#4B5059] leading-relaxed">
                          {isMobile
                            ? 'Zoom in to a street to see what people found there.'
                            : 'Tap a ward on the map for details, or use Map layers (top-left) to choose what shows.'}
                        </p>
                      )}
                      {isOverview && !isMobile && (
                        <p className="text-[11px] text-[#4B5059] leading-relaxed">
                          Pick a city above, search the header bar, or use locate on the map.
                        </p>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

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
                className="flex items-center gap-2 text-xs font-medium text-[#4B5059] hover:text-[#16181D] transition-colors w-max"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Dashboard
              </button>
              
              <div>
                <h2 className="text-xl font-medium text-[#16181D] tracking-tight mb-1">
                  City Grid Rankings
                </h2>
                <p className="text-sm text-[#4B5059]">
                  Sector-level civic performance scores.
                </p>
              </div>
            </div>

            {/* In Development Placeholder */}
            <div className="flex-1 flex flex-col items-center justify-center gap-6 pb-12">
              <div className="w-16 h-16 rounded-2xl bg-[#F1EFEA] border border-[#DCD9D2] flex items-center justify-center">
                <Target className="w-7 h-7 text-[#4B5059]" />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold text-[#33363C] mb-2">Rankings In Development</p>
                <p className="text-xs text-[#4B5059] max-w-[220px] leading-relaxed">
                  City-wide civic performance ranking engine is being calibrated against real sensor telemetry.
                </p>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#F1EFEA] border border-[#DCD9D2]">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span className="text-[10px] font-bold tracking-widest text-[#4B5059] uppercase">Calibrating</span>
              </div>
            </div>

          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
