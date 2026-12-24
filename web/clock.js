// A single timeline shared by input sampling and rendering. Consume the old
// input up to the event before changing it, including on a slow display.
export function fixedClock(step) {
  const interval = 1000 / 50;
  let last = 0,
    pending = 0;
  return {
    reset(now) {
      last = now;
      pending = 0;
    },
    sample(now) {
      pending += Math.max(0, now - last);
      last = Math.max(last, now);
      // Limit work per callback without discarding remaining simulation ticks.
      for (let i = 0; i < 12 && pending >= interval; i++) {
        pending -= interval;
        step(last - pending);
      }
      return Math.min(1, pending / interval);
    },
  };
}
