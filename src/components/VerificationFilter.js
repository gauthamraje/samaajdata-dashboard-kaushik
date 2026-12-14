import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Check, ShieldCheck, X } from 'lucide-react';

/**
 * Map filter button + dropdown + chips for the dataset-level "Data Health" facet.
 * All names/labels/colours come from the `config` prop (src/config/verificationFilter.js); nothing here is hardcoded.
 *
 * Props
 *  - config:       VERIFICATION_FILTER
 *  - options:      [{ name, count }] from /api/tiles/filters (already in display order)
 *  - selected:     string[] of selected value names
 *  - onChange:     (nextSelected: string[]) => void
 *  - open / onOpenChange: dropdown state (owned by App so other dropdowns can react)
 *
 * Renders nothing when the backend returned no options (older backend → feature hidden).
 */
const known = (config, name) => config.values[name] || { label: name, color: '#71717a' };

export default function VerificationFilter({ config, options, selected, onChange, open, onOpenChange }) {
  const ref = useRef(null);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onOpenChange(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [open, onOpenChange]);

  if (!options || options.length === 0) return null;

  const toggle = (name) =>
    onChange(selected.includes(name) ? selected.filter(n => n !== name) : [...selected, name]);

  const selectedOptions = options.filter(o => selected.includes(o.name));
  const emptyFor = selectedOptions.find(o => o.count === 0);
  const active = selected.length > 0 || open;

  return (
    <div className="relative" ref={ref} data-filter-id={config.id}>
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors border ${
          active
            ? 'bg-[#F1EFEA] text-[#16181D] border-[#16181D] shadow-md'
            : 'bg-[#F6F5F2]/80 backdrop-blur-md text-[#33363C] border-[#DCD9D2] hover:border-[#9C978D] hover:bg-[#F6F5F2]'
        }`}
      >
        <ShieldCheck className="w-4 h-4" />
        {selected.length > 0 ? config.countLabel(selected.length) : config.label}
        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full mt-2 left-0 w-[min(260px,calc(100vw-1.5rem))] bg-white border border-[#DCD9D2] rounded-xl shadow-2xl overflow-hidden z-[700]"
          >
            <div className="px-4 pt-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-[#4B5059]">{config.title}</div>
            <div role="listbox" aria-multiselectable="true" className="py-1">
              {options.map(opt => {
                const meta = known(config, opt.name);
                const checked = selected.includes(opt.name);
                return (
                  <button
                    key={opt.name}
                    type="button"
                    role="option"
                    aria-selected={checked}
                    onClick={() => toggle(opt.name)}
                    className="w-full flex items-center gap-3 px-4 py-2 text-sm text-[#16181D] hover:bg-[#F1EFEA] transition-colors"
                  >
                    <span className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${checked ? 'bg-[#F1EFEA] border-[#16181D]' : 'border-[#9C978D]'}`}>
                      {checked && <Check className="w-3 h-3 text-[#16181D]" strokeWidth={3} />}
                    </span>
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                    <span className="flex-1 text-left">{meta.label}</span>
                    <span className="text-xs text-[#4B5059] tabular-nums">{opt.count.toLocaleString()}</span>
                  </button>
                );
              })}
            </div>
            {emptyFor && (
              <div className="px-4 py-2 text-xs text-[#4B5059] border-t border-[#DCD9D2]">
                {config.emptyText(known(config, emptyFor.name).label)}
              </div>
            )}
            <div className="flex items-center justify-between px-4 py-2 border-t border-[#DCD9D2] text-xs">
              <span className="text-[#4B5059]">{selected.length} selected</span>
              {selected.length > 0 && (
                <button type="button" onClick={() => onChange([])} className="text-[#33363C] hover:text-[#16181D] hover:underline underline-offset-4">
                  Clear
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** One removable chip per selected value, styled like the dataset chips. */
export function VerificationFilterChips({ config, selected, onChange }) {
  return selected.map(name => {
    const meta = known(config, name);
    return (
      <span
        key={name}
        data-filter-id={config.id}
        className="flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full text-xs font-medium bg-[#F6F5F2]/80 backdrop-blur-md text-[#16181D] border border-[#DCD9D2]"
      >
        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
        <span className="truncate max-w-[120px] md:max-w-[180px]">{meta.label}</span>
        <button
          type="button"
          onClick={() => onChange(selected.filter(n => n !== name))}
          title={`Remove ${meta.label}`}
          className="text-[#4B5059] hover:text-[#16181D]"
        >
          <X className="w-3 h-3" />
        </button>
      </span>
    );
  });
}
