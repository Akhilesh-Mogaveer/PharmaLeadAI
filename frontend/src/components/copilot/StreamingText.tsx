import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

interface StreamingTextProps {
  text: string;
  /** Stream the text word by word (otherwise render it at once). */
  stream?: boolean;
  /** Milliseconds per word. */
  speed?: number;
  /** Render everything immediately (e.g. the user pressed "skip"). */
  skip?: boolean;
  onDone?: () => void;
  className?: string;
  lang?: string;
}

/** Reveals an answer word by word, like a live AI response, with a blinking caret while typing. */
export const StreamingText: React.FC<StreamingTextProps> = ({ text, stream = true, speed = 28, skip, onDone, className, lang }) => {
  const reduceMotion = useReducedMotion();
  const animated = stream && !reduceMotion;
  const words = text.split(/(\s+)/);
  const [count, setCount] = useState(animated ? 0 : words.length);
  const doneRef = useRef(false);

  useEffect(() => {
    if (!animated || skip) {
      setCount(words.length);
      return;
    }
    if (count >= words.length) return;
    const id = window.setTimeout(() => setCount((c) => c + 2), speed);
    return () => window.clearTimeout(id);
  }, [animated, skip, count, words.length, speed]);

  const finished = count >= words.length;
  useEffect(() => {
    if (finished && !doneRef.current) {
      doneRef.current = true;
      onDone?.();
    }
  }, [finished, onDone]);

  return (
    <span className={className} lang={lang} aria-live={finished ? undefined : 'polite'}>
      {finished ? text : words.slice(0, count).join('')}
      {!finished && <span className="inline-block w-[2px] h-[1em] -mb-[2px] ml-0.5 bg-current align-baseline animate-pulse" aria-hidden />}
    </span>
  );
};

/** Three bouncing dots shown while the assistant is "thinking". */
export const TypingDots: React.FC<{ className?: string }> = ({ className }) => (
  <span className={`inline-flex items-center gap-1 ${className ?? ''}`} aria-hidden>
    {[0, 1, 2].map((i) => (
      <span key={i} className="w-1.5 h-1.5 rounded-full bg-current motion-safe:animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
    ))}
  </span>
);
