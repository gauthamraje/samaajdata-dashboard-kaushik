import React from 'react';
import { motion } from 'framer-motion';
import { MapPin, Search, X } from 'lucide-react';

const STORAGE_KEY = 'samaajdata_seen_intro_v1';

export function hasSeenIntro() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markIntroSeen() {
  try {
    localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    /* ignore quota / private mode */
  }
}

/**
 * First-open orientation sheet — one sentence + two actions.
 * Mobile-first; safe to show on desktop too.
 */
export default function FirstVisitIntro({ onSearchArea, onBrowseMap, onDismiss }) {
  const dismiss = (then) => {
    markIntroSeen();
    onDismiss?.();
    then?.();
  };

  return (
    <motion.div
      key="first-visit-intro"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[3000] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 pb-[calc(4rem+env(safe-area-inset-bottom,0px))] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-visit-title"
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full sm:max-w-md bg-[#121212] border border-zinc-800 sm:rounded-2xl rounded-t-2xl shadow-2xl p-6 relative"
      >
        <button
          type="button"
          onClick={() => dismiss()}
          aria-label="Dismiss"
          className="absolute top-4 right-4 p-2 rounded-full text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-3">SamaajData</p>
        <h2 id="first-visit-title" className="text-xl font-medium text-white tracking-tight mb-2 pr-8">
          Understand your neighbourhood
        </h2>
        <p className="text-sm text-zinc-400 leading-relaxed mb-6">
          This map shows civic data near you — schools, health centres, street issues, and more. Explore an area, tap a pin for details, or compare two places.
        </p>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => dismiss(onSearchArea)}
            className="w-full min-h-[44px] rounded-xl bg-white text-black font-semibold text-sm flex items-center justify-center gap-2 hover:bg-zinc-200 active:scale-[0.98] transition-all"
          >
            <Search className="w-4 h-4" />
            Find & compare areas
          </button>
          <button
            type="button"
            onClick={() => dismiss(onBrowseMap)}
            className="w-full min-h-[44px] rounded-xl border border-zinc-700 bg-transparent text-zinc-100 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-zinc-800/60 active:scale-[0.98] transition-all"
          >
            <MapPin className="w-4 h-4" />
            See what’s here
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
