import React, { useEffect, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

/** Counts up from 0 to `to` when it appears (shows the final value at once when motion is reduced). */
export const CountUp: React.FC<{ to: number; duration?: number; delay?: number }> = ({ to, duration = 1.1, delay = 0.25 }) => {
  const reduceMotion = useReducedMotion();
  const [value, setValue] = useState(reduceMotion ? to : 0);
  useEffect(() => {
    if (reduceMotion) {
      setValue(to);
      return;
    }
    const controls = animate(0, to, { duration, delay, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setValue(Math.round(v)) });
    return () => controls.stop();
  }, [to, duration, delay, reduceMotion]);
  return <>{value}</>;
};
