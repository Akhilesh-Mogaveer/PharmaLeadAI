import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { cn } from '@/utils/formatters';

interface ParticleFieldProps {
  /** Particle colour as "r, g, b". */
  rgb?: string;
  /** Particles per 10,000 px² of area (capped). */
  density?: number;
  /** Max distance (px) at which two particles are linked. */
  linkDistance?: number;
  /** Peak opacity of particles. */
  opacity?: number;
  /** Add a soft glow around particles (dark backgrounds). */
  glow?: boolean;
  className?: string;
}

/**
 * Decorative "molecular network" background: slow drifting particles joined by faint links.
 * Canvas-based so it stays cheap; pauses when the tab is hidden and renders nothing
 * for visitors who prefer reduced motion.
 */
export const ParticleField: React.FC<ParticleFieldProps> = ({
  rgb = '20, 184, 166',
  density = 0.6,
  linkDistance = 130,
  opacity = 0.55,
  glow = false,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    type P = { x: number; y: number; vx: number; vy: number; r: number; phase: number };
    let particles: P[] = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const seed = () => {
      const count = Math.min(90, Math.max(14, Math.round(((w * h) / 10000) * density)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25 - 0.05,
        r: 1 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;
        if (p.y < -10) p.y = h + 10;
        if (p.y > h + 10) p.y = -10;
      }
      // Links
      ctx.lineWidth = 0.6;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d = Math.hypot(dx, dy);
          if (d < linkDistance) {
            ctx.strokeStyle = `rgba(${rgb}, ${((1 - d / linkDistance) * opacity * 0.45).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      // Particles (gentle twinkle)
      ctx.shadowBlur = glow ? 8 : 0;
      ctx.shadowColor = `rgba(${rgb}, 0.9)`;
      for (const p of particles) {
        const a = opacity * (0.55 + 0.45 * Math.sin(time / 900 + p.phase));
        ctx.fillStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      raf = requestAnimationFrame(draw);
    };

    const start = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };
    const onVisibility = () => (document.hidden ? cancelAnimationFrame(raf) : start());

    resize();
    start();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduceMotion, rgb, density, linkDistance, opacity, glow]);

  if (reduceMotion) return null;
  return <canvas ref={canvasRef} aria-hidden className={cn('pointer-events-none absolute inset-0 w-full h-full', className)} />;
};
