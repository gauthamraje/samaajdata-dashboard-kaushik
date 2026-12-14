import React from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';

/** Everyday names — never show raw Multi */
const TYPE_LABELS = {
  Multi: 'Street checks',
  Infrastructure: 'Street checks',
  Schools: 'Schools',
  School: 'Schools',
  Facility: 'Health centres',
  'Public Toilets': 'Public toilets',
  Toilets: 'Public toilets',
  'Water Quality': 'Household water checks',
  'Household Audit': 'Household water checks',
  'Water Availability': 'Household water checks',
  Trees: 'Trees',
  Rainfall: 'Rain gauges',
  Walkability: 'Footpath checks',
  Roads: 'Road checks',
  StreetLights: 'Street light checks',
  'Drain Audit': 'Drain audits',
  'Waste Audit': 'Waste audits',
  'Waste Segregation': 'Waste segregation checks',
};

const plainType = (t) => TYPE_LABELS[t] || t;

const fmt = (n) => {
  const x = Number(n);
  if (!Number.isFinite(x)) return '—';
  return x.toLocaleString('en-IN');
};

/**
 * Collapsible city totals for the left Explore panel.
 */
export default function CitySummaryCard({
  cityName,
  total = 0,
  typeCounts = {},
  loading = false,
  expanded = false,
  onToggle,
}) {
  if (!cityName || cityName === 'India') return null;

  const rows = Object.entries(typeCounts || {})
    .reduce((acc, [type, count]) => {
      const label = plainType(type);
      const prev = acc.find((r) => r.label === label);
      if (prev) prev.count += Number(count) || 0;
      else acc.push({ label, count: Number(count) || 0 });
      return acc;
    }, [])
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <div className="rounded-xl border border-[#DCD9D2] bg-white overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full min-h-[48px] px-3.5 py-3 flex items-center gap-2 text-left hover:bg-[#F1EFEA]/80 transition-colors"
        aria-expanded={expanded}
      >
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#4B5059]">In this city</p>
          <p className="text-sm font-extrabold text-[#16181D] truncate leading-tight">{cityName}</p>
          <p className="text-xs text-[#4B5059] mt-0.5 tabular-nums">
            {loading ? 'Counting records…' : `${fmt(total)} records`}
          </p>
        </div>
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin text-[#4B5059] shrink-0" />
        ) : (
          <ChevronDown
            className={`w-4 h-4 text-[#4B5059] shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {expanded && !loading && (
        <div className="border-t border-[#E8E5DE] px-3.5 py-2.5 max-h-52 overflow-y-auto">
          {rows.length === 0 ? (
            <p className="text-xs text-[#4B5059]">No records in this city’s map box yet.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {rows.map((row) => (
                <li key={row.label} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-[#33363C] truncate">{row.label}</span>
                  <span className="font-semibold text-[#16181D] tabular-nums shrink-0">{fmt(row.count)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[10px] text-[#9C978D] mt-2 leading-snug">
            Counts use the city’s map box (approx).
          </p>
        </div>
      )}
    </div>
  );
}
