import React, { useEffect, useRef, useState } from 'react';
import { formatIDR } from '../utils/expenseLogic';

interface AnimatedRupiahProps {
  value: number;
  className?: string;
  'data-testid'?: string;
}

/**
 * Smoothly animates Rupiah currency transitions using requestAnimationFrame ease-out cubic,
 * respecting prefers-reduced-motion automatically.
 */
export function AnimatedRupiah({
  value,
  className,
  'data-testid': testId,
}: AnimatedRupiahProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const previousRef = useRef(value);

  useEffect(() => {
    const startValue = previousRef.current;
    const endValue = value;
    previousRef.current = value;

    if (startValue === endValue) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplayValue(endValue);
      return;
    }

    const duration = 360;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startValue + (endValue - startValue) * eased);
      setDisplayValue(next);
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value]);

  return (
    <span data-testid={testId} className={className}>
      {formatIDR(displayValue)}
    </span>
  );
}
