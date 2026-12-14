import React from 'react';
import { X } from 'lucide-react';
import { motion } from 'framer-motion';

/** Mini sheet after tapping/clicking an empty map spot. */
export default function WardPickCard({ onSeeWard, onClose, isMobile }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.18 }}
      className={`${
        isMobile
          ? // Fixed above bottom nav (same clearance as places strip) so iPhone safe-area can’t bury the CTA
            'fixed left-3 right-3 z-[2050] bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))]'
          : 'absolute left-1/2 -translate-x-1/2 bottom-6 z-[650] w-[min(100%-1.5rem,24rem)]'
      }`}
      role="region"
      aria-label="Ward at this pin"
    >
      <div className="rounded-2xl border border-[#DCD9D2] bg-white/95 backdrop-blur-md shadow-2xl p-4">
        <div className="flex items-start justify-between gap-3 mb-2">
          <p className="text-base font-medium text-[#16181D]">Ward at this pin</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss ward pin"
            className="w-10 h-10 -mr-1 -mt-1 rounded-full flex items-center justify-center text-[#4B5059] hover:text-[#16181D] hover:bg-[#F1EFEA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-[#4B5059] leading-relaxed mb-3">
          See official ward boundaries and local context for this spot — helpful before you act on street issues nearby.
        </p>
        <button
          type="button"
          onClick={onSeeWard}
          className="w-full min-h-[48px] rounded-xl bg-[#16181D] text-white text-base font-semibold hover:bg-[#2a2d33] active:scale-[0.98] transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16181D]"
        >
          See this ward
        </button>
      </div>
    </motion.div>
  );
}
