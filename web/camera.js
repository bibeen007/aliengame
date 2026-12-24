// Camera measurements are CSS pixels. The drawing buffer's DPR never enters aiming.
export const ZOOM_KEY = 'aliengame.camera.zoom.v1';
export const limitZoom = (value) => (Number.isFinite(value) ? Math.max(0.65, Math.min(1.8, value)) : 1);

export function loadZoom() {
  try {
    const saved = localStorage.getItem(ZOOM_KEY);
    return saved && Number(saved) > 0 ? limitZoom(Number(saved)) : 1;
  } catch {
    return 1;
  }
}

export function wheelZoom(zoom, delta, mode) {
  // Firefox can report lines or pages, precision touchpads report fractional pixels.
  const pixels = delta * (mode === 1 ? 32 : mode === 2 ? 240 : 1);
  return limitZoom(zoom * Math.exp(-Math.max(-300, Math.min(300, pixels)) * 0.0015));
}

export function projection(rect, zoom) {
  const aspect = rect.width / rect.height;
  const baseWidth = Math.min(1250, Math.max(560, 510 * aspect));
  const h = Math.min(1120, baseWidth / aspect) / zoom;
  const w = h * aspect;
  return {
    w,
    h,
    aim(x, y) {
      const dx = ((x - rect.left) / rect.width - 0.5) * w;
      const dy = ((y - rect.top) / rect.height - 0.5) * h;
      return Math.atan2(dy, dx);
    },
  };
}
