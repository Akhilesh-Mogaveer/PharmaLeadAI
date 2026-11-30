import React from 'react';
import { motion } from 'framer-motion';

interface AuroraBackgroundProps {
  children?: React.ReactNode;
  className?: string;
  showRadialGradient?: boolean;
}

export const AuroraBackground: React.FC<AuroraBackgroundProps> = ({
  children,
  className = '',
  showRadialGradient = true,
}) => {
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Animated Aurora layers */}
      <div className="absolute inset-0 pointer-events-none opacity-40 dark:opacity-50 overflow-hidden mix-blend-screen">
        <motion.div
          animate={{
            x: ['-10%', '15%', '-5%', '-10%'],
            y: ['0%', '-20%', '10%', '0%'],
            scale: [1, 1.15, 0.95, 1],
          }}
          transition={{
            duration: 22,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="absolute -top-[30%] -left-[20%] w-[140%] h-[140%] rounded-full blur-[110px]"
          style={{
            background:
              'radial-gradient(circle, rgba(13, 148, 136, 0.45) 0%, rgba(6, 182, 212, 0.25) 35%, rgba(99, 102, 241, 0.15) 70%, transparent 100%)',
          }}
        />

        <motion.div
          animate={{
            x: ['10%', '-15%', '8%', '10%'],
            y: ['-10%', '15%', '-5%', '-10%'],
            scale: [1.1, 0.9, 1.15, 1.1],
          }}
          transition={{
            duration: 28,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="absolute -bottom-[20%] -right-[15%] w-[120%] h-[120%] rounded-full blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(79, 70, 229, 0.35) 0%, rgba(13, 148, 136, 0.2) 40%, rgba(14, 165, 233, 0.1) 75%, transparent 100%)',
          }}
        />
      </div>

      {showRadialGradient && (
        <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,_transparent_20%,_rgba(11,22,44,0.7)_100%)] dark:block hidden" />
      )}

      <div className="relative z-10">{children}</div>
    </div>
  );
};
