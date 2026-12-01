const MARGIN = 0.02;
const V_MIN = -1;
const V_MAX = 2;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** Plot scale that fits 0, 1 and both handle values, with a margin. */
export function curveScale(y1: number, y2: number) {
  const yMax = Math.max(1, y1, y2) + MARGIN;
  const yMin = Math.min(0, y1, y2) - MARGIN;
  const ySpan = Math.max(0.2, yMax - yMin);
  return { yMin, yMax, ySpan };
}

/**
 * Value under a vertical plot position, after the scale has grown to fit it.
 * `py` is 0 at the top of the plot and 1 at the bottom.
 * The returned value plots back onto `py`, so the handle stays on the pointer
 * while the graph adapts.
 */
export function curveValueAt(py: number, other: number) {
  const hi = Math.max(1, other);
  const lo = Math.min(0, other);
  const yMax = hi + MARGIN;
  const yMin = lo - MARGIN;
  const ySpan = yMax - yMin;
  const interior = yMax - py * ySpan;
  if (interior >= lo && interior <= hi) return clamp(interior, V_MIN, V_MAX);
  if (interior > hi) {
    if (py <= 0.001) return V_MAX;
    return clamp(MARGIN / py + lo - MARGIN * 2, V_MIN, V_MAX);
  }
  if (py >= 0.999) return V_MIN;
  return clamp(yMax - (MARGIN * py) / (1 - py), V_MIN, V_MAX);
}
