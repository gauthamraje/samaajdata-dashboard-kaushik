import React, { useEffect, useState } from 'react';
import { ArrowLeft, Loader2, Users, X, ChevronRight, MapPin } from 'lucide-react';
import API_BASE from '../config';

/**
 * Privacy-safe Active Ninjas panel.
 * Uses /api/tiles/ninjas/viewport and /api/tiles/ninjas/:id — never shows names or coordinates.
 */
export default function ActiveNinjasPanel({
  ninjas = [],
  total = 0,
  truncated = false,
  loading = false,
  onClose,
}) {
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setDetailError(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);
    fetch(`${API_BASE}/api/tiles/ninjas/${selectedId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      })
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch(() => {
        if (!cancelled) setDetailError('Could not load this ninja.');
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedId]);

  if (selectedId) {
    return (
      <div className="flex flex-col max-h-[min(70vh,420px)]">
        <div className="px-4 pt-3 pb-2 border-b border-zinc-800/80 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ml-auto w-7 h-7 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="px-4 py-4 overflow-y-auto flex-1">
          {detailLoading && (
            <div className="flex justify-center py-10">
              <Loader2 className="w-5 h-5 text-zinc-500 animate-spin" />
            </div>
          )}
          {detailError && <p className="text-sm text-amber-400/90">{detailError}</p>}
          {detail && !detailLoading && (
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Field volunteer</p>
                <h3 className="text-base font-semibold text-white leading-snug">{detail.label || 'Ninja'}</h3>
                {(detail.city || detail.state) && (
                  <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {[detail.city, detail.state].filter(Boolean).join(', ')}
                  </p>
                )}
              </div>

              {(detail.interests || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {detail.interests.slice(0, 8).map((tag) => (
                    <span key={tag} className="px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-800 text-zinc-300 border border-zinc-700/60">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {detail.activity != null && (
                  <div className="p-3 rounded-xl bg-zinc-900/50 border border-zinc-800">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Activity</p>
                    <p className="text-sm font-semibold text-emerald-400">{detail.activity}</p>
                  </div>
                )}
                {detail.active_since_label && (
                  <div className="p-3 rounded-xl bg-zinc-900/50 border border-zinc-800">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Active since</p>
                    <p className="text-sm font-semibold text-zinc-200">{detail.active_since_label}</p>
                  </div>
                )}
              </div>

              {(detail.fields || []).length > 0 && (
                <div className="rounded-xl border border-zinc-800 overflow-hidden">
                  {(detail.fields || []).slice(0, 12).map((f, i) => (
                    <div
                      key={`${f.label}-${i}`}
                      className={`px-3 py-2.5 flex flex-col gap-0.5 ${i > 0 ? 'border-t border-zinc-800/80' : ''}`}
                    >
                      <span className="text-[10px] text-zinc-500">{f.label}</span>
                      <span className="text-xs text-zinc-200 break-words">{String(f.value)}</span>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[10px] text-zinc-600 leading-relaxed">
                Names and exact locations are hidden to protect privacy.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col max-h-[min(70vh,420px)]">
      <div className="px-5 pt-4 pb-3 border-b border-zinc-800/80 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">Active Ninjas</p>
          <p className="text-[13px] font-semibold text-white mt-0.5 truncate">
            {loading ? 'Updating…' : total > 0 ? `${total.toLocaleString()} in this view` : 'None in this view'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="overflow-y-auto flex-1">
        {loading && ninjas.length === 0 && (
          <div className="flex justify-center py-10">
            <Loader2 className="w-5 h-5 text-zinc-500 animate-spin" />
          </div>
        )}

        {!loading && ninjas.length === 0 && (
          <div className="px-5 py-6 flex flex-col items-center gap-3 text-center">
            <div className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center">
              <Users className="w-5 h-5 text-zinc-500" />
            </div>
            <p className="text-sm text-zinc-300 leading-relaxed">
              No field volunteers in this map view yet. Pan or zoom to another area, or check back when People data is loaded.
            </p>
          </div>
        )}

        {ninjas.length > 0 && (
          <ul className="py-1">
            {ninjas.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(n.id)}
                  className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-zinc-900/70 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-zinc-100 truncate">{n.label || 'Ninja'}</p>
                    <p className="text-[11px] text-zinc-500 truncate">
                      {[n.subcategory, n.active_since_label].filter(Boolean).join(' · ') || 'Field volunteer'}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-600 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {truncated && (
          <p className="px-4 py-2 text-[10px] text-zinc-600 border-t border-zinc-800/60">
            Showing a subset — zoom in for a tighter area.
          </p>
        )}
      </div>

      <div className="px-5 py-3 border-t border-zinc-800/80">
        <p className="text-[10px] text-zinc-600 font-medium">
          Names and field coordinates are not shared, to protect privacy.
        </p>
      </div>
    </div>
  );
}
