import React from 'react';

/**
 * Decorative hero visual for the landing page.
 * Intentionally NOT MapLibre — a second WebGL map on `/` was racing the real
 * map on `/map` (context loss / 0-size canvas after SPA handoff).
 */
export default function LandingMapPreview({ className = '' }) {
  return (
    <div
      className={className}
      aria-hidden="true"
      style={{
        width: '100%',
        height: '100%',
        minHeight: 240,
        position: 'relative',
        overflow: 'hidden',
        background:
          'radial-gradient(120% 80% at 70% 30%, #d7e4dc 0%, #c5d0c8 42%, #aeb8b0 100%)',
      }}
    >
      {/* Soft “map” grid + Bangalore-ish focus blob — CSS only */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0.35,
          backgroundImage:
            'linear-gradient(rgba(20,40,30,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(20,40,30,0.12) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '18%',
          top: '22%',
          width: '64%',
          height: '56%',
          borderRadius: '42% 58% 50% 50% / 48% 42% 58% 52%',
          background:
            'radial-gradient(circle at 40% 40%, rgba(15,61,46,0.28), rgba(15,61,46,0.05) 70%, transparent 75%)',
          filter: 'blur(0.5px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '46%',
          top: '44%',
          width: 10,
          height: 10,
          borderRadius: '50%',
          background: '#0f3d2e',
          boxShadow: '0 0 0 6px rgba(15,61,46,0.18)',
          transform: 'translate(-50%, -50%)',
        }}
      />
    </div>
  );
}
