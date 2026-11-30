import React from 'react';

interface DotGridBackgroundProps {
  className?: string;
  dotColor?: string;
  dotSize?: number;
  gap?: number;
  maskRadial?: boolean;
  children?: React.ReactNode;
}

export const DotGridBackground: React.FC<DotGridBackgroundProps> = ({
  className = '',
  dotColor = 'currentColor',
  dotSize = 1.25,
  gap = 24,
  maskRadial = true,
  children,
}) => {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div
        className="absolute inset-0 pointer-events-none opacity-20 dark:opacity-25"
        style={{
          backgroundImage: `radial-gradient(${dotColor} ${dotSize}px, transparent ${dotSize}px)`,
          backgroundSize: `${gap}px ${gap}px`,
          maskImage: maskRadial
            ? 'radial-gradient(ellipse at center, black 40%, transparent 80%)'
            : undefined,
          WebkitMaskImage: maskRadial
            ? 'radial-gradient(ellipse at center, black 40%, transparent 80%)'
            : undefined,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
};
