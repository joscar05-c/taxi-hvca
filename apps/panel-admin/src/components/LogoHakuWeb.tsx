import React from 'react';

export interface LogoHakuWebProps {
  size?: number;
  variant?: 'inti' | 'ande' | 'oficial';
  className?: string;
}

/**
 * Logotipo oficial de Haku Ride para Web / Panel Admin.
 */
export function LogoHakuWeb({
  size = 44,
  className = '',
}: LogoHakuWebProps) {
  return (
    <img
      src="/haku-logo.png"
      width={size}
      height={size}
      alt="Haku Ride"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.24) }}
      className={`object-contain select-none ${className}`}
    />
  );
}
