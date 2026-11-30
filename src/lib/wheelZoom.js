/**
 * Wheel-zoom sensitivity: how much map zoom one mouse-wheel notch travels.
 *
 * The value lives outside React because two very different places need it:
 *   * the slider at the bottom of the base-map panel (a React component), and
 *   * `SmoothWheelZoom` inside MapCanvas, which reads the wheel event inside a
 *     long-lived effect and must react to a change *without* being torn down
 *     and rebuilt (rebuilding it would drop the pending zoom target and any
 *     running animation).
 *
 * A tiny module-level store plus subscribers covers both: the slider writes,
 * the wheel handler is notified and simply swaps its step size. Like the base
 * map choice, the setting is persisted in localStorage and survives reloads.
 *
 * The default (0.25 level per notch) is the feel the app shipped with: one
 * 100px wheel delta used to divide by 400 px/level, which is the same number.
 */

export const WHEEL_STEP_DEFAULT = 0.25;
export const WHEEL_STEP_MIN = 0.05;
export const WHEEL_STEP_MAX = 0.5;
export const WHEEL_STEP_INCREMENT = 0.05;

const LS_KEY = "detour:wheelStep";

/** Snap to the slider's step grid and keep the value inside [min, max]. */
export function normalizeWheelStep(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return WHEEL_STEP_DEFAULT;
  const snapped = Math.round(num / WHEEL_STEP_INCREMENT) * WHEEL_STEP_INCREMENT;
  const clamped = Math.min(WHEEL_STEP_MAX, Math.max(WHEEL_STEP_MIN, snapped));
  // 0.05 steps still land on values like 0.30000000000000004 after rounding;
  // two decimals is exactly the slider's resolution.
  return Math.round(clamped * 100) / 100;
}

function readStored() {
  if (typeof window === "undefined") return WHEEL_STEP_DEFAULT;
  try {
    const saved = window.localStorage.getItem(LS_KEY);
    if (saved === null || saved === "") return WHEEL_STEP_DEFAULT;
    return normalizeWheelStep(saved);
  } catch {
    /* ignore private-mode failures */
    return WHEEL_STEP_DEFAULT;
  }
}

let current = readStored();
const listeners = new Set();

/** Current sensitivity, in zoom levels per wheel notch. */
export function readWheelStep() {
  return current;
}

/** Persist a new sensitivity and notify every subscriber right away. */
export function writeWheelStep(value) {
  const next = normalizeWheelStep(value);
  const changed = next !== current;
  current = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LS_KEY, String(next));
    } catch {
      /* ignore */
    }
  }
  if (changed) listeners.forEach((listener) => listener(next));
  return next;
}

/** Subscribe to changes; returns the unsubscribe function. */
export function subscribeWheelStep(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Another tab (or the same app reloaded elsewhere) adjusting the slider should
// reach this tab too, so the setting never drifts between open windows.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== LS_KEY) return;
    const next = readStored();
    if (next === current) return;
    current = next;
    listeners.forEach((listener) => listener(next));
  });
}
