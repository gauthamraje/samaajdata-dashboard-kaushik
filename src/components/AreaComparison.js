import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft, Activity, School, Hospital, AlertTriangle, Lightbulb, MapPin,
  Navigation, Loader2, X, ClipboardCheck, Trash2, Droplet, Search,
} from 'lucide-react';
import { wardDisplayName } from '../geo/boundaries';

const fmt = (n) => {
  if (n === null || n === undefined) return '—';
  if (n === 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${Math.round(n / 1_000)}K`;
  if (typeof n === 'number' && !Number.isInteger(n)) return n.toFixed(2);
  return Number(n).toLocaleString('en-IN');
};

const metricValue = (m) => {
  if (!m || m.available === false) return null;
  return m.value;
};

/** Sum selected API type keys from a ward's typeCounts (citizen-facing buckets). */
const sumTypes = (typeCounts, keys) => {
  if (!typeCounts) return null;
  let sum = 0;
  let hit = false;
  for (const k of keys) {
    if (typeCounts[k] != null) {
      sum += Number(typeCounts[k]) || 0;
      hit = true;
    }
  }
  return hit ? sum : null;
};

/** Curated ward compare rows — labels match Explore; keys are API subcategory names. */
const WARD_COMPARE_ROWS = [
  { key: 'schools', label: 'Schools', icon: School, types: ['Schools', 'School'] },
  { key: 'health', label: 'Health centres', icon: Hospital, types: ['Facility', 'Health'] },
  { key: 'street', label: 'Street checks', icon: ClipboardCheck, types: ['Multi', 'Infrastructure'] },
  { key: 'lights', label: 'Street light checks', icon: Lightbulb, types: ['StreetLights'] },
  { key: 'waste', label: 'Waste & garbage checks', icon: Trash2, types: ['Waste Segregation', 'Waste Audit'] },
  { key: 'water', label: 'Water checks', icon: Droplet, types: ['Water Availability', 'Water Quality', 'Household Audit'] },
  { key: 'drains', label: 'Drain audits', icon: AlertTriangle, types: ['Drain Audit'] },
  { key: 'toilets', label: 'Public toilets', icon: MapPin, types: ['Toilets', 'Public Toilets'] },
];

const MetricRow = ({ label, valueA, valueB, icon: Icon }) => {
  const aMissing = valueA === null || valueA === undefined;
  const bMissing = valueB === null || valueB === undefined;
  const numA = aMissing ? 0 : Number(valueA);
  const numB = bMissing ? 0 : Number(valueB);
  const max = Math.max(numA, numB, 1);
  const pA = aMissing ? 0 : Math.min(100, (numA / max) * 100);
  const pB = bMissing ? 0 : Math.min(100, (numB / max) * 100);

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono text-[#33363C] w-14 text-left">{aMissing ? '—' : fmt(numA)}</span>
        <div className="flex items-center gap-1.5 min-w-0">
          {Icon && <Icon className="w-3 h-3 text-[#4B5059] shrink-0" />}
          <span className="text-[9px] font-bold text-[#4B5059] uppercase tracking-widest text-center truncate">{label}</span>
        </div>
        <span className="text-xs font-mono text-[#33363C] w-14 text-right">{bMissing ? '—' : fmt(numB)}</span>
      </div>
      <div className="flex items-center gap-1 w-full h-1.5">
        <div className="flex-1 h-full bg-[#F1EFEA] rounded-l-full overflow-hidden flex justify-end">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pA}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="h-full bg-blue-500 rounded-l-full"
          />
        </div>
        <div className="w-px h-3 bg-[#DCD9D2] shrink-0" />
        <div className="flex-1 h-full bg-[#F1EFEA] rounded-r-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pB}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="h-full bg-purple-500 rounded-r-full"
          />
        </div>
      </div>
    </div>
  );
};

const emptyMetrics = {
  area_km2: null,
  metrics: {
    schools_operational: { available: false },
    phcs: { available: false },
    potholes: { available: false },
    lights_not_working: { available: false },
    blackspots: { available: false },
  },
};

function WardSlotCard({ slot, ward, onClear, onOpenNukkad, colorClass }) {
  const p = ward?.props || {};
  const name = ward ? wardDisplayName(p) : null;
  const hasKm = p.km2 != null && p.km2 !== '';
  const hasPop = p.pop2011 != null && p.pop2011 !== '';
  return (
    <div className="rounded-xl border border-[#DCD9D2] bg-white p-4 flex flex-col gap-2 min-h-[7.5rem]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${colorClass}`} />
          <span className="text-[10px] font-bold text-[#4B5059] tracking-widest uppercase">Ward {slot}</span>
        </div>
        {ward && typeof onClear === 'function' && (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] font-semibold text-[#4B5059] hover:text-[#16181D] inline-flex items-center gap-0.5"
          >
            <X className="w-3 h-3" /> Clear
          </button>
        )}
      </div>
      {ward ? (
        <>
          <p className="text-sm font-semibold text-[#16181D] leading-snug">{name}</p>
          <p className="text-[11px] text-[#4B5059] leading-relaxed">
            {[p.city, p.ac_name, p.zone].filter(Boolean).join(' · ')}
          </p>
          {(hasKm || hasPop) && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="rounded-lg bg-[#F6F5F2] px-2.5 py-2">
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059]">Area</p>
                <p className="text-sm font-semibold text-[#16181D] tabular-nums mt-0.5">
                  {hasKm ? `${Number(p.km2).toLocaleString('en-IN')} km²` : '—'}
                </p>
              </div>
              <div className="rounded-lg bg-[#F6F5F2] px-2.5 py-2">
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059]">Pop (2011)</p>
                <p className="text-sm font-semibold text-[#16181D] tabular-nums mt-0.5">
                  {hasPop ? Number(p.pop2011).toLocaleString('en-IN') : '—'}
                </p>
              </div>
            </div>
          )}
          {ward.loading && (
            <span className="text-[11px] text-[#4B5059] inline-flex items-center gap-1.5">
              <Loader2 className="w-3 h-3 animate-spin" /> Loading counts…
            </span>
          )}
          {!ward.loading && (
            <p className="text-[11px] text-[#33363C] font-medium">
              {fmt(ward.total || 0)} records nearby (approx)
            </p>
          )}
          {typeof onOpenNukkad === 'function' && (
            <button
              type="button"
              onClick={onOpenNukkad}
              className="mt-1 text-left text-[11px] font-semibold text-[#C2410C] hover:underline"
            >
              More on Nukkad
            </button>
          )}
        </>
      ) : (
        <p className="text-sm text-[#4B5059] leading-relaxed">
          {slot === 'A' ? 'Use your location or tap a ward on the map.' : 'Tap a nearby ward for Ward B.'}
        </p>
      )}
    </div>
  );
}

export default function AreaComparison({
  regionAData,
  regionBData,
  SearchInputA,
  SearchInputB,
  setIsComparing,
  onBackToMaps,
  compareMode = 'wards',
  onCompareModeChange,
  compareWardA = null,
  compareWardB = null,
  onClearCompareWard,
  onLocateCompareWard,
  onSearchComparePlace,
  onPickCompareOnMap,
  locateCompareBusy = false,
  locateCompareError = '',
  onOpenWardNukkad,
  focusCities = [],
  selectedCity = null,
  onCitySelect,
  onShowIndia,
}) {
  const isWards = compareMode === 'wards';
  const [placeQuery, setPlaceQuery] = useState('');
  const cmA = regionAData?.compareMetrics || emptyMetrics;
  const cmB = regionBData?.compareMetrics || emptyMetrics;
  const mA = cmA.metrics || emptyMetrics.metrics;
  const mB = cmB.metrics || emptyMetrics.metrics;

  const loading = Boolean(regionAData?.compareLoading || regionBData?.compareLoading);

  const areaRows = [
    { key: 'schools', label: 'Schools (Operational)', icon: School, a: metricValue(mA.schools_operational), b: metricValue(mB.schools_operational) },
    { key: 'phcs', label: 'Primary Health Centres', icon: Hospital, a: metricValue(mA.phcs), b: metricValue(mB.phcs) },
    { key: 'potholes', label: 'Potholes', icon: AlertTriangle, a: metricValue(mA.potholes), b: metricValue(mB.potholes) },
    { key: 'lights', label: 'Street lights not working', icon: Lightbulb, a: metricValue(mA.lights_not_working), b: metricValue(mB.lights_not_working) },
    { key: 'blackspots', label: 'Garbage / blackspots', icon: MapPin, a: metricValue(mA.blackspots), b: metricValue(mB.blackspots) },
  ];

  const wardRows = WARD_COMPARE_ROWS.map((row) => ({
    ...row,
    a: sumTypes(compareWardA?.typeCounts, row.types),
    b: sumTypes(compareWardB?.typeCounts, row.types),
  })).filter((row) => row.a != null || row.b != null);

  const anyAreaData = areaRows.some((r) => r.a !== null || r.b !== null);
  const nextSlot = !compareWardA ? 'A' : !compareWardB ? 'B' : null;
  const bothWards = Boolean(compareWardA && compareWardB);
  const pickHint = !compareWardA
    ? 'Search a place, use your location, or pick Ward A on the map.'
    : !compareWardB
      ? 'Add Ward B the same way — search, locate, or pick on the map.'
      : 'Both wards selected — clear one to re-pick.';

  const submitPlaceSearch = (e) => {
    e?.preventDefault?.();
    const q = placeQuery.trim();
    if (q.length < 2 || typeof onSearchComparePlace !== 'function') return;
    onSearchComparePlace(q);
  };

  const wardScorecard = (compareWardA || compareWardB) ? (
    <div className="flex flex-col gap-4 pt-2 border-t border-[#E8E5DE]">
      <div className="flex justify-between items-center px-1">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
          <span className="text-[10px] font-bold text-[#4B5059] tracking-widest uppercase truncate">
            {compareWardA ? wardDisplayName(compareWardA.props || {}) : 'Ward A'}
          </span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-bold text-[#4B5059] tracking-widest uppercase truncate text-right">
            {compareWardB ? wardDisplayName(compareWardB.props || {}) : 'Ward B'}
          </span>
          <div className="w-2.5 h-2.5 rounded-full bg-purple-500 shrink-0" />
        </div>
      </div>
      <span className="text-[9px] font-bold text-[#4B5059] uppercase tracking-widest">
        Nearby (approx)
      </span>
      {wardRows.length === 0 && !(compareWardA?.loading || compareWardB?.loading) && (
        <p className="text-xs text-[#4B5059]">
          No schools, health centres, or street checks in these ward areas yet — try another city or zoom in.
        </p>
      )}
      {wardRows.map((row) => (
        <MetricRow
          key={row.key}
          label={row.label}
          valueA={row.a}
          valueB={row.b}
          icon={row.icon}
        />
      ))}
      <p className="text-[10px] text-[#9C978D] leading-relaxed">
        Counts use each ward’s map box (approx). Street checks are citizen street audits (not the raw “Multi” label).
      </p>
    </div>
  ) : null;

  return (
    <motion.div
      key="comparison-view"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col h-full absolute inset-0 bg-[#F6F5F2] z-[60]"
    >
      <div className="shrink-0 px-5 pt-5 pb-3 border-b border-[#E8E5DE] bg-[#F6F5F2]/95 backdrop-blur-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {typeof onBackToMaps === 'function' && (
            <button
              type="button"
              onClick={onBackToMaps}
              className="flex items-center gap-2 min-h-[40px] px-3 rounded-lg text-xs font-semibold text-[#16181D] bg-[#F1EFEA] border border-[#DCD9D2] hover:bg-[#F1EFEA] hover:text-[#16181D] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back to maps
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsComparing(false)}
            className="flex items-center gap-2 min-h-[40px] px-3 rounded-lg text-xs font-semibold text-[#16181D] bg-[#F1EFEA] border border-[#DCD9D2] hover:bg-[#F1EFEA] hover:text-[#16181D] transition-colors"
          >
            Done comparing
          </button>
        </div>
        <span className="text-[10px] text-[#4B5059] font-medium text-right leading-snug max-w-[10rem] shrink-0">
          {isWards ? 'Ward A · Ward B' : 'Area A · Area B'}
        </span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col gap-6 [&::-webkit-scrollbar]:hidden">
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-medium text-[#16181D] tracking-tight">
            {isWards ? 'Compare two wards' : 'Compare two areas'}
          </h2>
          <p className="text-sm text-[#4B5059] leading-relaxed">
            {isWards
              ? 'Pick two wards, then read the scorecard side by side. Search or locate first; tap the map only if you prefer.'
              : 'Search or pan Area A and Area B on the map, then read schools, health centres, and street issues below.'}
          </p>
        </div>

        {typeof onCompareModeChange === 'function' && (
          <div className="flex items-center gap-1.5 p-1 rounded-full border border-[#DCD9D2] bg-white w-max max-w-full">
            <button
              type="button"
              onClick={() => onCompareModeChange('wards')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                isWards ? 'bg-[#16181D] text-white' : 'text-[#33363C] hover:bg-[#F1EFEA]'
              }`}
            >
              Wards
            </button>
            <button
              type="button"
              onClick={() => onCompareModeChange('areas')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                !isWards ? 'bg-[#16181D] text-white' : 'text-[#33363C] hover:bg-[#F1EFEA]'
              }`}
            >
              Map areas
            </button>
          </div>
        )}

        {isWards ? (
          <>
            {/* When both wards are set: A|B identity first, then scorecard. Pick UI only while choosing. */}
            {bothWards ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <WardSlotCard
                    slot="A"
                    ward={compareWardA}
                    colorClass="bg-blue-500"
                    onClear={() => onClearCompareWard?.('A')}
                    onOpenNukkad={compareWardA ? () => onOpenWardNukkad?.(compareWardA) : undefined}
                  />
                  <WardSlotCard
                    slot="B"
                    ward={compareWardB}
                    colorClass="bg-purple-500"
                    onClear={() => onClearCompareWard?.('B')}
                    onOpenNukkad={compareWardB ? () => onOpenWardNukkad?.(compareWardB) : undefined}
                  />
                </div>
                {wardScorecard}
              </>
            ) : (
              <>
                {(focusCities.length > 0 || typeof onShowIndia === 'function') && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059]">
                      Start in a city
                    </span>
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

                {typeof onSearchComparePlace === 'function' && nextSlot && (
                  <form className="flex flex-col gap-2" onSubmit={submitPlaceSearch}>
                    <label htmlFor="sd-compare-place" className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059]">
                      {`Find Ward ${nextSlot}`}
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1 min-w-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5059]" aria-hidden />
                        <input
                          id="sd-compare-place"
                          type="search"
                          autoComplete="off"
                          value={placeQuery}
                          onChange={(e) => setPlaceQuery(e.target.value)}
                          placeholder="Colony, area or city"
                          disabled={locateCompareBusy}
                          className="w-full min-h-[44px] pl-10 pr-3 rounded-lg border border-[#DCD9D2] bg-white text-[16px] text-[#16181D] placeholder:text-[#9C978D] focus:outline-none focus:border-[#9C978D]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={locateCompareBusy || placeQuery.trim().length < 2}
                        className="shrink-0 min-h-[44px] px-4 rounded-lg bg-[#16181D] text-white text-sm font-semibold disabled:opacity-50"
                      >
                        Add
                      </button>
                    </div>
                  </form>
                )}

                {typeof onLocateCompareWard === 'function' && (
                  <button
                    type="button"
                    onClick={onLocateCompareWard}
                    disabled={locateCompareBusy}
                    className="w-full min-h-[44px] rounded-lg bg-[#C2410C] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#9A3412] active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm"
                  >
                    {locateCompareBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Navigation className="w-4 h-4" />
                    )}
                    {locateCompareBusy ? 'Finding your ward…' : 'Use my location'}
                  </button>
                )}

                {typeof onPickCompareOnMap === 'function' && nextSlot && (
                  <button
                    type="button"
                    onClick={onPickCompareOnMap}
                    className="w-full min-h-[44px] rounded-lg border border-[#DCD9D2] bg-white text-[#16181D] font-semibold text-sm hover:bg-[#F1EFEA] active:scale-[0.98] transition-all"
                  >
                    {`Pick Ward ${nextSlot} on the map`}
                  </button>
                )}

                {locateCompareError ? (
                  <p className="text-xs text-[#9A3412] leading-relaxed">{locateCompareError}</p>
                ) : (
                  <p className="text-[11px] text-[#4B5059] leading-relaxed">{pickHint}</p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <WardSlotCard
                    slot="A"
                    ward={compareWardA}
                    colorClass="bg-blue-500"
                    onClear={() => onClearCompareWard?.('A')}
                    onOpenNukkad={compareWardA ? () => onOpenWardNukkad?.(compareWardA) : undefined}
                  />
                  <WardSlotCard
                    slot="B"
                    ward={compareWardB}
                    colorClass="bg-purple-500"
                    onClear={() => onClearCompareWard?.('B')}
                    onOpenNukkad={compareWardB ? () => onOpenWardNukkad?.(compareWardB) : undefined}
                  />
                </div>

                {wardScorecard}
              </>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-col gap-3">{SearchInputA}{SearchInputB}</div>

            <div className="flex justify-between items-center px-1">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <span className="text-[10px] font-bold text-[#4B5059] tracking-widest uppercase">Area A</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-[#4B5059] tracking-widest uppercase">Area B</span>
                <div className="w-2.5 h-2.5 rounded-full bg-purple-500" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#DCD9D2] bg-white p-4">
                <span className="text-[9px] font-bold text-[#4B5059] uppercase tracking-widest">Area</span>
                <p className="text-lg font-medium text-blue-500 mt-1">
                  {cmA.area_km2 == null ? '—' : `${fmt(cmA.area_km2)} km²`}
                </p>
              </div>
              <div className="rounded-xl border border-[#DCD9D2] bg-white p-4">
                <span className="text-[9px] font-bold text-[#4B5059] uppercase tracking-widest">Area</span>
                <p className="text-lg font-medium text-purple-500 mt-1">
                  {cmB.area_km2 == null ? '—' : `${fmt(cmB.area_km2)} km²`}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-5 pt-2 border-t border-[#E8E5DE]">
              <span className="text-[9px] font-bold text-[#4B5059] uppercase tracking-widest">Infrastructure</span>
              <MetricRow label={areaRows[0].label} valueA={areaRows[0].a} valueB={areaRows[0].b} icon={areaRows[0].icon} />
              <MetricRow label={areaRows[1].label} valueA={areaRows[1].a} valueB={areaRows[1].b} icon={areaRows[1].icon} />
            </div>

            <div className="flex flex-col gap-5 pt-2 border-t border-[#E8E5DE]">
              <span className="text-[9px] font-bold text-[#4B5059] uppercase tracking-widest">Issues</span>
              <MetricRow label={areaRows[2].label} valueA={areaRows[2].a} valueB={areaRows[2].b} icon={areaRows[2].icon} />
              <MetricRow label={areaRows[3].label} valueA={areaRows[3].a} valueB={areaRows[3].b} icon={areaRows[3].icon} />
              <MetricRow label={areaRows[4].label} valueA={areaRows[4].a} valueB={areaRows[4].b} icon={areaRows[4].icon} />
            </div>

            {loading && (
              <div className="flex items-center gap-3 p-4 rounded-xl border border-dashed border-[#E8E5DE]">
                <Activity className="w-4 h-4 text-[#4B5059] animate-pulse" />
                <span className="text-xs text-[#4B5059] font-medium">Updating scorecard…</span>
              </div>
            )}

            {!loading && !anyAreaData && (
              <div className="flex items-center gap-3 p-4 rounded-xl border border-dashed border-[#E8E5DE]">
                <Activity className="w-4 h-4 text-[#4B5059]" />
                <span className="text-xs text-[#4B5059] font-medium">No data in these areas</span>
              </div>
            )}
          </>
        )}

        <div className="pb-8" />
      </div>
    </motion.div>
  );
}
