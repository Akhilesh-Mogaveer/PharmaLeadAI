import React from 'react';

interface StarBorderProps {
  as?: React.ElementType;
  className?: string;
  color?: string;
  speed?: string;
  children: React.ReactNode;
  onClick?: () => void;
}

export const StarBorder: React.FC<StarBorderProps> = ({
  as: Component = 'div',
  className = '',
  color = '#14b8a6',
  speed = '6s',
  children,
  onClick,
  ...props
}) => {
  return (
    <Component
      className={`relative inline-block py-[1px] px-[1px] overflow-hidden rounded-full ${className}`}
      onClick={onClick}
      {...props}
    >
      <div
        className="absolute w-[300%] h-[50%] opacity-70 bottom-0 right-[-100%] rounded-full animate-star-movement-bottom z-0"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 10%)`,
          animationDuration: speed,
        }}
      />
      <div
        className="absolute w-[300%] h-[50%] opacity-70 top-0 left-[-100%] rounded-full animate-star-movement-top z-0"
        style={{
          background: `radial-gradient(circle, ${color}, transparent 10%)`,
          animationDuration: speed,
        }}
      />
      <style>{`
        @keyframes starMovementTop {
          0% { transform: translate(0%, 0%); }
          100% { transform: translate(100%, 0%); }
        }
        @keyframes starMovementBottom {
          0% { transform: translate(0%, 0%); }
          100% { transform: translate(-100%, 0%); }
        }
        .animate-star-movement-top {
          animation: starMovementTop linear infinite;
        }
        .animate-star-movement-bottom {
          animation: starMovementBottom linear infinite;
        }
      `}</style>
      <div className="relative z-10 w-full h-full rounded-full">{children}</div>
    </Component>
  );
};
