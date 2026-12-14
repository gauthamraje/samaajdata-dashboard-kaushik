import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { School, Hospital, AlertTriangle, Lightbulb, MapPin, Columns2, ChevronUp, X } from 'lucide-react';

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
  initialMode = 'half',
}) {
  const [mode, setMode] = useState(initialMode); // 'handle' | 'half'
  const mA = regionAData?.compareMetrics?.metrics || {};
  const mB = regionBData?.compareMetrics?.metrics || {};
  const loading = Boolean(regionAData?.compareLoading || regionBData?.compareLoading);

  if (mode === 'handle') {
    return (
      <div className="absolute inset-x-0 bottom-0 z-[640] px-3 pb-3 pointer-events-none">
        <button
          type="button"
          onClick={() => setMode('half')}
          className="pointer-events-auto w-full flex items-center justify-between gap-3 rounded-2xl border border-zinc-600 bg-[#0A0A0A]/95 backdrop-blur-md shadow-2xl px-4 min-h-[48px] active:scale-[0.99] transition-transform"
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
      </div>
    );
  }

  return (
    <motion.div
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="absolute inset-x-0 bottom-0 z-[640] pointer-events-none"
    >
      <div className="pointer-events-auto mx-0 rounded-t-3xl border border-zinc-700 border-b-0 bg-[#121212]/98 backdrop-blur-md shadow-[0_-12px_40px_rgba(0,0,0,0.55)] max-h-[min(52vh,420px)] flex flex-col overflow-hidden">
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
                {loading ? 'Updating scores…' : 'Pan the map, then read the scorecard'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit compare"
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

        <div className="shrink-0 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1 border-t border-zinc-800 flex gap-2">
          <button
            type="button"
            onClick={() => setMode('handle')}
            className="min-h-[44px] px-3 rounded-xl border border-zinc-700 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
          >
            Hide
          </button>
          <button
            type="button"
            onClick={onOpenFullScorecard}
            className="flex-1 min-h-[44px] rounded-xl bg-white text-zinc-900 text-sm font-bold hover:bg-zinc-200"
          >
            Full scorecard · search areas
          </button>
        </div>
      </div>
    </motion.div>
  );
}
