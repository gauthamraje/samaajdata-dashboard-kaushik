import React, { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { nukkadWardUrl } from '../config';

/**
 * In-app window for Nukkad ward details (iframe + chrome).
 * Embed always uses /ward?lat&long (Nukkad CSP allows framing from samaajdata.org).
 * Optional `url` (GeoJSON nukkad_url) is only for “Open in new tab”.
 * mode: 'centre' | 'pin'
 */
export default function NukkadWardOverlay({ lat, lng, mode = 'pin', url: urlProp, onClose, isMobile }) {
  const [iframeFailed, setIframeFailed] = useState(false);
  const embedUrl = nukkadWardUrl(lat, lng);
  const externalUrl = urlProp || embedUrl;
  const title =
    mode === 'centre' ? 'Ward at map centre · from Nukkad' : 'Ward at your pin · from Nukkad';

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      className={`fixed inset-0 z-[4000] flex ${isMobile ? 'items-stretch' : 'items-center justify-center p-6'} bg-[#16181D]/40`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <motion.div
        initial={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.98 }}
        animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1 }}
        exit={isMobile ? { y: '100%' } : { opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className={`flex flex-col bg-white overflow-hidden shadow-2xl ${
          isMobile
            ? 'w-full h-full'
            : 'w-full max-w-3xl h-[min(85vh,900px)] rounded-2xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 bg-[#F6F5F2] text-[#16181D]">
          <p className="text-sm font-medium truncate">{title}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ward info"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#33363C] hover:text-[#16181D] hover:bg-[#F1EFEA] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 relative bg-[#F1EFEA]">
          {!iframeFailed ? (
            <iframe
              title={title}
              src={embedUrl}
              className="absolute inset-0 w-full h-full border-0"
              referrerPolicy="no-referrer-when-downgrade"
              sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-popups-to-escape-sandbox"
              onError={() => setIframeFailed(true)}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
              <p className="text-base text-[#33363C]">
                Ward details couldn't load in this window.
              </p>
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-lg bg-[#F1EFEA] text-[#16181D] text-base font-medium"
              >
                Open on Nukkad
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 py-2 border-t border-[#E8E5DE] bg-[#F6F5F2] flex justify-end">
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-[#4B5059] hover:text-[#16181D] underline underline-offset-2"
          >
            Open in new tab
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </motion.div>
    </motion.div>
  );
}
