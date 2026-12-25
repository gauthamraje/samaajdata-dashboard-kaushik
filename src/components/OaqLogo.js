import React from 'react';

/**
 * Official OAQ (Open Air Quality, https://oaq.notf.in/radio.svg) mark.
 * Shown on all ward-level and comparison air quality cards sourced from NOTF OAQ.
 */
export function OaqLogo({ className = 'w-3.5 h-3.5 shrink-0' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#008080"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
      <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.4" />
      <circle cx="12" cy="12" r="2" fill="#008080" />
      <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.4" />
      <path d="M19.1 4.9C23 8.8 23 15.2 19.1 19.1" />
    </svg>
  );
}

/**
 * Light-mode teal attribution pill stamped on air quality data sourced from NOTF OAQ.
 * Pass href={null} when rendered inside a <button> to avoid nested interactive elements.
 */
export function OaqBadge({ size = 'sm', href = 'https://oaq.notf.in/', label = 'OAQ' }) {
  const sizeCls =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[9px] gap-1'
      : 'px-2 py-0.5 text-[10px] gap-1.5';
  const iconCls = size === 'xs' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0';

  const inner = (
    <>
      <OaqLogo className={iconCls} />
      <span>{label}</span>
    </>
  );

  const baseCls = `inline-flex items-center rounded-full bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] font-semibold tracking-wide shrink-0 ${sizeCls}`;

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title="Source: OAQ (Open Air Quality · oaq.notf.in)"
        className={`${baseCls} hover:bg-[#CCFBF1] hover:border-[#5EEAD4] transition-colors`}
      >
        {inner}
      </a>
    );
  }

  return (
    <span title="Source: OAQ (Open Air Quality · oaq.notf.in)" className={baseCls}>
      {inner}
    </span>
  );
}
