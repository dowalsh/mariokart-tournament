import { useEffect, useRef, useState } from "react";

/** A random racer for each turn. Nobody comes up twice until everyone has had a go. */
export function useSpotlight(ids: string[], turn: number): string | null {
  const [star, setStar] = useState<string | null>(null);
  const seen = useRef<string[]>([]);
  const pool = useRef(ids);
  pool.current = ids;
  const ready = ids.length > 0;
  useEffect(() => {
    let left = pool.current.filter((id) => !seen.current.includes(id));
    if (!left.length) {
      const last = seen.current[seen.current.length - 1];
      seen.current = [];
      left = pool.current.filter((id) => id !== last || pool.current.length === 1);
    }
    const next = left[Math.floor(Math.random() * left.length)];
    if (!next) return;
    seen.current.push(next);
    setStar(next);
  }, [turn, ready]);
  return star;
}
