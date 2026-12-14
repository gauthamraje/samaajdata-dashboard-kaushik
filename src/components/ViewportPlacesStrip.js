import React from 'react';
import { ChevronRight, ChevronDown, X } from 'lucide-react';

const formatChipMetric = (n) => {
  if (!n || n === 0) return '0';
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  return Number(n).toLocaleString();
};

/**
 * Collapsible Places / Issues strip for the current map view.
 * Tap opens Explore summary; dismiss hides until restored.
 */
export default function ViewportPlacesStrip({
  totalAssets = 0,
  totalChallenges = 0,
  neighbourhoodLabel,
  onOpen,
  onDismiss,
  areaTag,
}) {
  return (
    <div className="flex items-stretch gap-1.5 w-[min(calc(100vw-1.5rem),20.5rem)]">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Neighbourhood summary: ${totalAssets} places, ${totalChallenges} issues. Open area summary.`}
        className="flex flex-col items-stretch gap-1.5 pl-3.5 pr-3 py-2.5 rounded-2xl bg-white/95 backdrop-blur-md border border-[#DCD9D2] shadow-2xl active:scale-[0.98] transition-transform min-w-0 flex-1 text-left"
      >
        <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] leading-none">
          {areaTag ? `${areaTag} · in view` : 'In this map view'}
        </span>
        {neighbourhoodLabel ? (
          <span className="text-[11px] font-semibold text-[#16181D] leading-snug line-clamp-2 break-words">
            {neighbourhoodLabel}
          </span>
        ) : null}
        <div className="flex items-center gap-3">
          <div className="flex flex-col items-start">
            <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] leading-none mb-1">Places</span>
            <span className="text-sm font-bold text-emerald-400 leading-none tabular-nums">{formatChipMetric(totalAssets)}</span>
          </div>
          <div className="w-px h-7 bg-[#DCD9D2]" />
          <div className="flex flex-col items-start">
            <span className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] leading-none mb-1">Issues</span>
            <span className={`text-sm font-bold leading-none tabular-nums ${totalChallenges > 0 ? 'text-amber-400' : 'text-[#33363C]'}`}>
              {formatChipMetric(totalChallenges)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 pl-1 ml-auto">
            <span className={`w-1.5 h-1.5 rounded-full ${totalChallenges > 0 ? 'bg-amber-500' : 'bg-emerald-500'}`} />
            <ChevronRight className="w-3.5 h-3.5 text-[#4B5059]" />
          </div>
        </div>
        <span className="text-[9px] text-[#4B5059] flex items-center gap-1">
          Tap to open Explore <ChevronDown className="w-3 h-3" />
        </span>
      </button>
      {typeof onDismiss === 'function' && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Hide places and issues strip"
          className="shrink-0 w-9 rounded-2xl bg-white/95 border border-[#DCD9D2] text-[#4B5059] hover:text-[#16181D] flex items-center justify-center"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
