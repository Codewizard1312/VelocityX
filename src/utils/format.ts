export function formatTimeMs(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const millis = safe % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export function formatShortGap(ms: number): string {
  if (ms <= 0) return 'LEADER';
  return `+${(ms / 1000).toFixed(3)}s`;
}

export function formatCredits(n: number): string {
  return n.toLocaleString('en-US');
}

export function upgradeCost(level: number, base = 3500): number {
  return Math.round(base * Math.pow(1.65, level));
}
