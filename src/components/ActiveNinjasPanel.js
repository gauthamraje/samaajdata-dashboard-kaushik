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
  /** e.g. "in this ward" — default is map view */
  scopeLabel = 'in this view',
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
        <div className="px-4 pt-3 pb-2 border-b border-[#E8E5DE] flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="flex items-center gap-1.5 text-xs font-medium text-[#4B5059] hover:text-[#16181D] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ml-auto w-7 h-7 rounded-full flex items-center justify-center text-[#4B5059] hover:text-[#16181D] hover:bg-[#F1EFEA] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="px-4 py-4 overflow-y-auto flex-1">
          {detailLoading && (
            <div className="flex justify-center py-10">
              <Loader2 className="w-5 h-5 text-[#4B5059] animate-spin" />
            </div>
          )}
          {detailError && <p className="text-sm text-amber-400/90">{detailError}</p>}
          {detail && !detailLoading && (
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#4B5059] mb-1">Field volunteer</p>
                <h3 className="text-base font-semibold text-[#16181D] leading-snug">{detail.label || 'Ninja'}</h3>
                {(detail.city || detail.state) && (
                  <p className="text-xs text-[#4B5059] mt-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {[detail.city, detail.state].filter(Boolean).join(', ')}
                  </p>
                )}
              </div>

              {(detail.interests || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {detail.interests.slice(0, 8).map((tag) => (
                    <span key={tag} className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#16181D] text-[#33363C] border border-[#DCD9D2]">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {detail.activity != null && (
                  <div className="p-3 rounded-xl bg-[#F1EFEA] border border-[#DCD9D2]">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] mb-1">Activity</p>
                    <p className="text-sm font-semibold text-emerald-400">{detail.activity}</p>
                  </div>
                )}
                {detail.active_since_label && (
                  <div className="p-3 rounded-xl bg-[#F1EFEA] border border-[#DCD9D2]">
                    <p className="text-[9px] font-bold uppercase tracking-widest text-[#4B5059] mb-1">Active since</p>
                    <p className="text-sm font-semibold text-[#16181D]">{detail.active_since_label}</p>
                  </div>
                )}
              </div>

              {(detail.fields || []).length > 0 && (
                <div className="rounded-xl border border-[#DCD9D2] overflow-hidden">
                  {(detail.fields || []).slice(0, 12).map((f, i) => (
                    <div
                      key={`${f.label}-${i}`}
                      className={`px-3 py-2.5 flex flex-col gap-0.5 ${i > 0 ? 'border-t border-[#E8E5DE]' : ''}`}
                    >
                      <span className="text-[10px] text-[#4B5059]">{f.label}</span>
                      <span className="text-xs text-[#16181D] break-words">{String(f.value)}</span>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-[10px] text-[#4B5059] leading-relaxed">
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
      <div className="px-5 pt-4 pb-3 border-b border-[#E8E5DE] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-widest text-[#4B5059]">Active citizens</p>
          <p className="text-[13px] font-semibold text-[#16181D] mt-0.5 truncate">
            {loading
              ? 'Updating…'
              : total > 0
                ? `${total.toLocaleString('en-IN')} ${scopeLabel}`
                : `None ${scopeLabel}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="w-7 h-7 rounded-full flex items-center justify-center text-[#4B5059] hover:text-[#16181D] hover:bg-[#F1EFEA] transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="overflow-y-auto flex-1">
        {loading && ninjas.length === 0 && (
          <div className="flex justify-center py-10">
            <Loader2 className="w-5 h-5 text-[#4B5059] animate-spin" />
          </div>
        )}

        {!loading && ninjas.length === 0 && (
          <div className="px-5 py-6 flex flex-col items-center gap-3 text-center">
            <div className="w-10 h-10 rounded-full bg-[#F1EFEA] border border-[#DCD9D2] flex items-center justify-center">
              <Users className="w-5 h-5 text-[#4B5059]" />
            </div>
            <p className="text-sm text-[#33363C] leading-relaxed">
              No active citizens {scopeLabel} right now. Try another area, or check back later.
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
                  className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-[#F1EFEA] transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#16181D] truncate">{n.label || 'Ninja'}</p>
                    <p className="text-[11px] text-[#4B5059] truncate">
                      {[n.subcategory, n.active_since_label].filter(Boolean).join(' · ') || 'Field volunteer'}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#4B5059] shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {truncated && (
          <p className="px-4 py-2 text-[10px] text-[#4B5059] border-t border-[#E8E5DE]">
            Showing a subset — zoom in for a tighter area.
          </p>
        )}
      </div>

      <div className="px-5 py-3 border-t border-[#E8E5DE]">
        <p className="text-[10px] text-[#4B5059] font-medium">
          Names and field coordinates are not shared, to protect privacy.
        </p>
      </div>
    </div>
  );
}
