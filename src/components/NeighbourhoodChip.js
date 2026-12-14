import React from 'react';
import { MapPin, Loader2 } from 'lucide-react';

/** Live “where am I?” cue from reverse-geocode while the map moves. */
export default function NeighbourhoodChip({ label, loading, className = '' }) {
  if (!label && !loading) return null;
  return (
    <div
      className={`inline-flex items-center gap-1.5 max-w-[min(100%,16rem)] pl-2.5 pr-3 py-1.5 rounded-full bg-black/85 backdrop-blur-md border border-zinc-700 shadow-xl ${className}`}
      title={label || 'Locating…'}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 text-zinc-400 animate-spin shrink-0" />
      ) : (
        <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      )}
      <span className="text-[11px] font-semibold text-zinc-100 truncate">
        {loading && !label ? 'Finding area…' : label}
      </span>
    </div>
  );
}
