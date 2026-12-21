import React from 'react';

/**
 * Official Nukkad mark (https://nukkad.s1d.me/favicon.svg).
 * Shown on every data card / section pulled from Nukkad.
 */
export function NukkadLogo({ className = 'w-3.5 h-3.5 shrink-0' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      className={className}
      aria-hidden="true"
    >
      <rect x="1" y="1" width="38" height="38" rx="10" fill="#161c27" />
      <path
        d="M9 31V15a6 6 0 0 1 6-6h16"
        fill="none"
        stroke="#f8f4ec"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M15 31V21a6 6 0 0 1 6-6h10"
        fill="none"
        stroke="#f8f4ec"
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity=".55"
      />
      <circle cx="27" cy="25" r="4.2" fill="#ef8f33" />
    </svg>
  );
}

/**
 * Warm light-mode attribution pill stamped on all data blocks sourced from Nukkad.
 */
export function NukkadBadge({ size = 'sm', href, label = 'Nukkad' }) {
  const sizeCls =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[9px] gap-1'
      : 'px-2 py-0.5 text-[10px] gap-1.5';
  const iconCls = size === 'xs' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0';

  const inner = (
    <>
      <NukkadLogo className={iconCls} />
      <span>{label}</span>
    </>
  );

  const baseCls = `inline-flex items-center rounded-full bg-[#FFF7ED] border border-[#FED7AA] text-[#9A3412] font-semibold tracking-wide shrink-0 ${sizeCls}`;

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title="Source: Nukkad"
        className={`${baseCls} hover:bg-[#FFEDD5] hover:border-[#FDBA74] transition-colors`}
      >
        {inner}
      </a>
    );
  }

  return (
    <span title="Source: Nukkad" className={baseCls}>
      {inner}
    </span>
  );
}
