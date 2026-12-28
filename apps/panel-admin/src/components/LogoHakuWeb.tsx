import React from 'react';

export interface LogoHakuWebProps {
  size?: number;
  variant?: 'inti' | 'ande';
  className?: string;
}

/**
 * Isotipo vectorial oficial de Haku Ride para Web / Panel Admin.
 */
export function LogoHakuWeb({
  size = 44,
  variant = 'ande',
  className = '',
}: LogoHakuWebProps) {
  const isInti = variant === 'inti';
  const bg = isInti ? '#FFB800' : '#0F2922';
  const fg = isInti ? '#0F2922' : '#FFFFFF';
  const route = isInti ? '#0F2922' : '#00C2A8';
  const dot = isInti ? '#00C2A8' : '#FFB800';
  const innerDot = isInti ? '#FFFFFF' : '#0F2922';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      aria-label="Haku Ride"
    >
      <rect x="2" y="2" width="96" height="96" rx="26" fill={bg} />
      <rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="24"
        fill="none"
        stroke={isInti ? 'rgba(15,41,34,0.14)' : 'rgba(0,194,168,0.34)'}
        strokeWidth="2"
      />
      <path
        d="M27 72 L34 28 C34.8 24 38 22 41.5 22 C45.2 22 47.4 25 46.7 28.8 L39.8 72 C39.2 75.5 36.2 78 32.6 78 C28.8 78 26.4 75.5 27 72 Z"
        fill={fg}
      />
      <path
        d="M54.5 72 L61.5 28 C62.3 24 65.5 22 69 22 C72.7 22 74.9 25 74.2 28.8 L67.3 72 C66.7 75.5 63.7 78 60.1 78 C56.3 78 53.9 75.5 54.5 72 Z"
        fill={fg}
      />
      <path
        d="M36 53 C46 47 56 44 68 41"
        stroke={route}
        strokeWidth="9.5"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="72" cy="27" r="7.2" fill={dot} />
      <circle cx="72" cy="27" r="2.8" fill={innerDot} />
    </svg>
  );
}
