'use client';
import { useEffect, useState } from 'react';

export function useQuartzPllPulse() {
  const [activePlanetaryNodes, setActivePlanetaryNodes] = useState(1);
  useEffect(() => {
    let idle = true;
    const tick = async () => {
      if (!idle) return;
      idle = false;
      try {
        const res = await fetch('/api/coherence/sync-pulse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: 'ui-pulse', allanLocked: true }),
        });
        const data = (await res.json()) as { activePlanetaryNodes?: number };
        if (data.activePlanetaryNodes != null) setActivePlanetaryNodes(data.activePlanetaryNodes);
      } catch { /* keep last known */ }
      idle = true;
    };
    const interval = setInterval(tick, 10_000);
    return () => { idle = false; clearInterval(interval); };
  }, []);
  return { activePlanetaryNodes };
}