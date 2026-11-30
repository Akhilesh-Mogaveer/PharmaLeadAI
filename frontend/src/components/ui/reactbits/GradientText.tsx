import React from 'react';

interface GradientTextProps {
  children: React.ReactNode;
  className?: string;
  colors?: string[];
  animationSpeed?: number;
  showBorder?: boolean;
}

export const GradientText: React.FC<GradientTextProps> = ({
  children,
  className = '',
  colors = ['#14b8a6', '#06b6d4', '#6366f1', '#14b8a6'],
  animationSpeed = 8,
  showBorder = false,
}) => {
  const gradientStyle = {
    backgroundImage: `linear-gradient(to right, ${colors.join(', ')})`,
    backgroundSize: '300% 100%',
    animation: `gradientMove ${animationSpeed}s ease infinite alternate`,
  };

  return (
    <span
      className={`relative inline-block bg-clip-text text-transparent ${className}`}
      style={gradientStyle}
    >
      <style>{`
        @keyframes gradientMove {
          0% { background-position: 0% 50%; }
          100% { background-position: 100% 50%; }
        }
      `}</style>
      {children}
      {showBorder && (
        <span
          className="absolute inset-0 rounded-lg pointer-events-none border border-transparent"
          style={{
            borderImage: `linear-gradient(to right, ${colors.join(', ')}) 1`,
          }}
        />
      )}
    </span>
  );
};
