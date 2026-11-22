/** Past a bound, the element moves `elastic` of the overflow. 0.2 matches a light rubber-band. */
export function rubberBand(value: number, min: number, max: number, elastic = 0.2) {
  if (value < min) return min + (value - min) * elastic;
  if (value > max) return max + (value - max) * elastic;
  return value;
}

/** Where a flick would land if it coasted briefly. Used to pick a dock slot. */
export function projectPoint(
  x: number,
  y: number,
  vx: number,
  vy: number,
  seconds = 0.16,
) {
  const cap = 2200;
  const clamp = (value: number) => Math.min(cap, Math.max(-cap, value));
  return { x: x + clamp(vx) * seconds, y: y + clamp(vy) * seconds };
}

/** Last pointer speed, px/s. Samples closer than a frame apart are ignored. */
export function trackVelocity() {
  let x = 0;
  let y = 0;
  let t = 0;
  let vx = 0;
  let vy = 0;
  return {
    sample(nextX: number, nextY: number) {
      const now = performance.now();
      const dt = (now - t) / 1000;
      if (t !== 0 && dt > 0.008 && dt < 0.08) {
        vx = (nextX - x) / dt;
        vy = (nextY - y) / dt;
      }
      x = nextX;
      y = nextY;
      t = now;
    },
    read() {
      return { x: vx, y: vy };
    },
  };
}

/**
 * Release spring. Writes position every frame and can be stopped mid-flight,
 * which is what makes a grab during the settle continue from the current spot.
 * Reduced motion snaps. Bounce stays small (damping just under critical).
 */
export function springTo(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  velX: number,
  velY: number,
  reduce: boolean,
  onFrame: (x: number, y: number) => void,
  onRest: () => void,
) {
  const cap = 1600;
  const vx0 = Math.min(cap, Math.max(-cap, velX));
  const vy0 = Math.min(cap, Math.max(-cap, velY));
  if (
    reduce ||
    (Math.hypot(toX - fromX, toY - fromY) < 0.5 && Math.hypot(vx0, vy0) < 40)
  ) {
    onFrame(toX, toY);
    onRest();
    return { stop() {} };
  }
  let x = fromX;
  let y = fromY;
  let vx = vx0;
  let vy = vy0;
  const stiffness = 280;
  const damping = 26;
  let last = performance.now();
  let frame = 0;
  let stopped = false;
  const step = (now: number) => {
    if (stopped) return;
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    vx += (-stiffness * (x - toX) - damping * vx) * dt;
    vy += (-stiffness * (y - toY) - damping * vy) * dt;
    x += vx * dt;
    y += vy * dt;
    onFrame(x, y);
    if (Math.hypot(x - toX, y - toY) < 0.4 && Math.hypot(vx, vy) < 24) {
      onFrame(toX, toY);
      onRest();
      return;
    }
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
    },
  };
}
