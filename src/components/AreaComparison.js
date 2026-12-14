import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft, Activity, School, Hospital, AlertTriangle, Lightbulb, MapPin
} from 'lucide-react';

const fmt = (n) => {
  if (n === null || n === undefined) return '—';
  if (n === 0) return '0';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${Math.round(n / 1_000)}K`;
  if (typeof n === 'number' && !Number.isInteger(n)) return n.toFixed(2);
  return Number(n).toLocaleString();
};

const metricValue = (m) => {
  if (!m || m.available === false) return null;
  return m.value;
};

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
        <span className="text-xs font-mono text-zinc-300 w-14 text-left">{aMissing ? '—' : fmt(numA)}</span>
        <div className="flex items-center gap-1.5 min-w-0">
          {Icon && <Icon className="w-3 h-3 text-zinc-500 shrink-0" />}
          <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest text-center truncate">{label}</span>
        </div>
        <span className="text-xs font-mono text-zinc-300 w-14 text-right">{bMissing ? '—' : fmt(numB)}</span>
      </div>
      <div className="flex items-center gap-1 w-full h-1.5">
        <div className="flex-1 h-full bg-zinc-900 rounded-l-full overflow-hidden flex justify-end">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pA}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="h-full bg-blue-500 rounded-l-full"
          />
        </div>
        <div className="w-px h-3 bg-zinc-700 shrink-0" />
        <div className="flex-1 h-full bg-zinc-900 rounded-r-full overflow-hidden">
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

export default function AreaComparison({
  regionAData,
  regionBData,
  SearchInputA,
  SearchInputB,
  setIsComparing,
  onBackToMaps,
}) {
  const cmA = regionAData?.compareMetrics || emptyMetrics;
  const cmB = regionBData?.compareMetrics || emptyMetrics;
  const mA = cmA.metrics || emptyMetrics.metrics;
  const mB = cmB.metrics || emptyMetrics.metrics;

  const loading = Boolean(regionAData?.compareLoading || regionBData?.compareLoading);

  const rows = [
    { key: 'schools', label: 'Schools (Operational)', icon: School, a: metricValue(mA.schools_operational), b: metricValue(mB.schools_operational) },
    { key: 'phcs', label: 'Primary Health Centres', icon: Hospital, a: metricValue(mA.phcs), b: metricValue(mB.phcs) },
    { key: 'potholes', label: 'Potholes', icon: AlertTriangle, a: metricValue(mA.potholes), b: metricValue(mB.potholes) },
    { key: 'lights', label: 'Street lights not working', icon: Lightbulb, a: metricValue(mA.lights_not_working), b: metricValue(mB.lights_not_working) },
    { key: 'blackspots', label: 'Garbage / blackspots', icon: MapPin, a: metricValue(mA.blackspots), b: metricValue(mB.blackspots) },
  ];

  const anyData = rows.some((r) => r.a !== null || r.b !== null);

  return (
    <motion.div
      key="comparison-view"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col h-full absolute inset-0 bg-[#0A0A0A] z-[60]"
    >
      {/* Sticky chrome — back to maps keeps compare mode; exit leaves it */}
      <div className="shrink-0 px-5 pt-5 pb-3 border-b border-zinc-800/80 bg-[#0A0A0A]/95 backdrop-blur-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {typeof onBackToMaps === 'function' && (
            <button
              type="button"
              onClick={onBackToMaps}
              className="flex items-center gap-2 min-h-[40px] px-3 rounded-lg text-xs font-semibold text-zinc-200 bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back to maps
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsComparing(false)}
            className="flex items-center gap-2 min-h-[40px] px-3 rounded-lg text-xs font-semibold text-zinc-200 bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 hover:text-white transition-colors"
          >
            Done comparing
          </button>
        </div>
        <span className="text-[10px] text-zinc-500 font-medium text-right leading-snug max-w-[10rem] shrink-0">
          Area A · Area B
        </span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col gap-6 [&::-webkit-scrollbar]:hidden">
      <div className="flex flex-col gap-2">
        <h2 className="text-xl font-medium text-white tracking-tight">Compare two areas</h2>
        <p className="text-sm text-zinc-400 leading-relaxed">
          Search or pan Area A and Area B on the map, then read schools, health centres, and street issues below.
        </p>
      </div>

      <div className="flex flex-col gap-3">{SearchInputA}{SearchInputB}</div>

      <div className="flex justify-between items-center px-1">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
          <span className="text-[10px] font-bold text-zinc-400 tracking-widest uppercase">Area A</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold text-zinc-400 tracking-widest uppercase">Area B</span>
          <div className="w-2.5 h-2.5 rounded-full bg-purple-500" />
        </div>
      </div>

      {/* Area */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-[#27272a] bg-[#121212] p-4">
          <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Area</span>
          <p className="text-lg font-medium text-blue-400 mt-1">
            {cmA.area_km2 == null ? '—' : `${fmt(cmA.area_km2)} km²`}
          </p>
        </div>
        <div className="rounded-xl border border-[#27272a] bg-[#121212] p-4">
          <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Area</span>
          <p className="text-lg font-medium text-purple-400 mt-1">
            {cmB.area_km2 == null ? '—' : `${fmt(cmB.area_km2)} km²`}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-5 pt-2 border-t border-zinc-800/60">
        <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Infrastructure</span>
        <MetricRow label={rows[0].label} valueA={rows[0].a} valueB={rows[0].b} icon={rows[0].icon} />
        <MetricRow label={rows[1].label} valueA={rows[1].a} valueB={rows[1].b} icon={rows[1].icon} />
      </div>

      <div className="flex flex-col gap-5 pt-2 border-t border-zinc-800/60">
        <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Issues</span>
        <MetricRow label={rows[2].label} valueA={rows[2].a} valueB={rows[2].b} icon={rows[2].icon} />
        <MetricRow label={rows[3].label} valueA={rows[3].a} valueB={rows[3].b} icon={rows[3].icon} />
        <MetricRow label={rows[4].label} valueA={rows[4].a} valueB={rows[4].b} icon={rows[4].icon} />
      </div>

      {loading && (
        <div className="flex items-center gap-3 p-4 rounded-xl border border-dashed border-zinc-800/80">
          <Activity className="w-4 h-4 text-zinc-600 animate-pulse" />
          <span className="text-xs text-zinc-500 font-medium">Updating scorecard…</span>
        </div>
      )}

      {!loading && !anyData && (
        <div className="flex items-center gap-3 p-4 rounded-xl border border-dashed border-zinc-800/80">
          <Activity className="w-4 h-4 text-zinc-600" />
          <span className="text-xs text-zinc-500 font-medium">No data in these areas</span>
        </div>
      )}

      <div className="pb-8" />
      </div>
    </motion.div>
  );
}
