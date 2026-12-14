import React from 'react';

const LOGO = `${process.env.PUBLIC_URL || ''}/brand/samaajdata-logo.png`;

/**
 * Site brand — logo mark (dark) for light chrome.
 * onClick should navigate home / scroll; href kept for open-in-new-tab.
 */
export default function BrandMark({ onClick, href = '/' }) {
  return (
    <a
      className="sd-brand"
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
      }}
    >
      <img
        className="sd-brand-logo"
        src={LOGO}
        alt="SamaajData"
        width={144}
        height={40}
        decoding="async"
      />
    </a>
  );
}
