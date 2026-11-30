import React from 'react';

export interface PharmaLeadLogoProps {
  variant?: 'horizontal' | 'full' | 'mark';
  theme?: 'auto' | 'light' | 'dark';
  className?: string;
  height?: number | string;
  alt?: string;
}

export const PharmaLeadLogo: React.FC<PharmaLeadLogoProps> = ({
  variant = 'horizontal',
  theme = 'auto',
  className = '',
  height,
  alt = 'PharmaLead AI — Pharmaceutical Sales Intelligence',
}) => {
  // Asset paths based on variant
  const darkSrc =
    variant === 'mark'
      ? '/brand/pharmalead-orbit-mark.png'
      : variant === 'full'
      ? '/brand/pharmalead-orbit-full-dark.png'
      : '/brand/pharmalead-orbit-horizontal-dark.png';

  const lightSrc =
    variant === 'mark'
      ? '/brand/pharmalead-orbit-mark.png'
      : variant === 'full'
      ? '/brand/pharmalead-orbit-full-light.png'
      : '/brand/pharmalead-orbit-horizontal-light.png';

  // Default heights:
  // horizontal: 36px (h-9)
  // full: 52px (h-13)
  // mark: 36px (h-9)
  const defaultHeightClass =
    variant === 'full'
      ? 'h-11 sm:h-13'
      : variant === 'mark'
      ? 'h-8 sm:h-9'
      : 'h-8 sm:h-9';

  const inlineStyle: React.CSSProperties = {
    objectFit: 'contain',
    ...(height ? { height: typeof height === 'number' ? `${height}px` : height } : {}),
  };

  if (theme === 'dark') {
    return (
      <img
        src={darkSrc}
        alt={alt}
        style={inlineStyle}
        className={`w-auto block select-none ${defaultHeightClass} ${className}`}
        loading="eager"
      />
    );
  }

  if (theme === 'light') {
    return (
      <img
        src={lightSrc}
        alt={alt}
        style={inlineStyle}
        className={`w-auto block select-none ${defaultHeightClass} ${className}`}
        loading="eager"
      />
    );
  }

  // Auto theme: switch with tailwind dark: classes
  return (
    <div className={`relative inline-flex items-center ${className}`}>
      {/* Light Mode Logo */}
      <img
        src={lightSrc}
        alt={alt}
        style={inlineStyle}
        className={`w-auto block dark:hidden select-none ${defaultHeightClass}`}
        loading="eager"
      />
      {/* Dark Mode Logo */}
      <img
        src={darkSrc}
        alt={alt}
        style={inlineStyle}
        className={`w-auto hidden dark:block select-none ${defaultHeightClass}`}
        loading="eager"
      />
    </div>
  );
};
