import { useEffect, useRef, useState } from "react";
import { useReduceMotion } from "../art/useReduceMotion";

/**
 * Animates a number toward `value` (instant under "remove animations"). Returns the formatted string.
 * `null` means "no reading yet": the first real value is shown at once, never counted up from 0, because a transient
 * "0.0" next to a risk word would be a wrong safety reading.
 */
export function useCountUp(value: number | null, decimals = 0, duration = 900): string {
  const reduce = useReduceMotion();
  const [shown, setShown] = useState<number | null>(value);
  const from = useRef<number | null>(value);
  useEffect(() => {
    if (value === null) { setShown(null); from.current = null; return; }
    const base = from.current;
    if (reduce || duration <= 0 || base === null) { setShown(value); from.current = value; return; }
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / duration);
      const v = base + (value - base) * (1 - Math.pow(1 - p, 3));
      setShown(v);
      from.current = v;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, reduce]);
  return (shown ?? 0).toFixed(decimals);
}
