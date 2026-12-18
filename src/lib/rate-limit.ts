/**
 * Small in-memory limiter. It resets on restart and counts per process, which
 * is enough for a single container. Use a shared store if you run several.
 */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  return function isAllowed(key: string): boolean {
    const now = Date.now();
    for (const [storedKey, times] of hits) {
      const recent = times.filter((time) => now - time < windowMs);
      if (recent.length > 0) hits.set(storedKey, recent);
      else hits.delete(storedKey);
    }

    const times = hits.get(key) ?? [];
    if (times.length >= limit) return false;
    hits.set(key, [...times, now]);
    return true;
  };
}
