import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import ActiveNinjasPanel from './ActiveNinjasPanel';

/**
 * Mobile-first sheet for Active Ninjas opened from a pin card.
 * Reuses viewport ninja data — does not imply messaging or pin assignment.
 */
export default function CommunityNearbySheet({
  isMobile,
  ninjas,
  total,
  truncated,
  loading,
  onClose,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      className={`fixed inset-0 z-[2600] flex ${isMobile ? 'items-end pb-[calc(4rem+env(safe-area-inset-bottom,0px))]' : 'items-center justify-center p-6'} bg-[#16181D]/40`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      role="dialog"
      aria-modal="true"
      aria-label="Community nearby"
      onClick={onClose}
    >
      <motion.div
        initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.98 }}
        animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1 }}
        exit={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className={`bg-white border border-[#DCD9D2] overflow-hidden shadow-2xl flex flex-col ${
          isMobile
            ? 'w-full max-h-[min(78dvh,640px)] rounded-t-3xl pb-[env(safe-area-inset-bottom,0px)]'
            : 'w-full max-w-md rounded-2xl max-h-[min(80vh,520px)]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {isMobile && (
          <div className="flex justify-center pt-2 pb-1 shrink-0">
            <div className="w-10 h-1 rounded-full bg-[#9C978D]" />
          </div>
        )}
        <div className="px-5 pt-2 pb-1 shrink-0">
          <p className="text-sm font-semibold text-[#16181D]">Community nearby</p>
          <p className="text-[11px] text-[#4B5059] leading-relaxed mt-0.5">
            Field volunteers active in this map view — not a chat or helpdesk.
          </p>
        </div>
        <div className="flex-1 min-h-0 overflow-hidden">
          <ActiveNinjasPanel
            ninjas={ninjas}
            total={total}
            truncated={truncated}
            loading={loading}
            onClose={onClose}
          />
        </div>
      </motion.div>
    </motion.div>
  );
}
