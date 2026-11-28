import L from "leaflet";

/**
 * Overlapping-route rendering.
 *
 * When several routes share a stretch of road they are drawn with a small
 * lateral offset (ordered by route index, like Google Maps) so the strokes stay
 * readable instead of stacking on top of each other.
 *
 * The offset is only applied where another route actually runs nearby, and it is
 * tapered to zero at the route ends and at every waypoint (corner), so the drawn
 * line still passes exactly through the original vertices — the geometry and the
 * waypoint markers never drift.
 */

const DEFAULT_SPACING = 5; // px of lateral displacement per route index step
const NEAR_PX = 10; // segments closer than this count as overlapping
const FULL_PX = 2.5; // closer than this = full displacement
const TAPER_STEPS = 6; // vertices used to ramp the offset in/out around a corner
const MAX_SEGMENTS = 26000;
const MAX_POINTS = 14000;

const distToSegment = (p, a, b) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
};

const buildGrid = (projected) => {
  const cell = NEAR_PX;
  const grid = new Map();
  let segments = 0;
  for (let ri = 0; ri < projected.length; ri += 1) {
    const pts = projected[ri];
    for (let i = 0; i < pts.length - 1; i += 1) {
      segments += 1;
      if (segments > MAX_SEGMENTS) return null;
      const a = pts[i];
      const b = pts[i + 1];
      const entry = { ri, a, b };
      const steps = Math.min(64, Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (cell / 2))));
      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const key = `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
        const bucket = grid.get(key);
        if (bucket) bucket.push(entry);
        else grid.set(key, [entry]);
      }
    }
  }
  return { grid, cell };
};

const overlapWeights = (projected, ri, index) => {
  const pts = projected[ri];
  const weights = new Float32Array(pts.length);
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    const cx = Math.floor(p.x / index.cell);
    const cy = Math.floor(p.y / index.cell);
    let best = Infinity;
    for (let ox = -1; ox <= 1 && best > FULL_PX; ox += 1) {
      for (let oy = -1; oy <= 1 && best > FULL_PX; oy += 1) {
        const bucket = index.grid.get(`${cx + ox},${cy + oy}`);
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k += 1) {
          const seg = bucket[k];
          if (seg.ri === ri) continue;
          const d = distToSegment(p, seg.a, seg.b);
          if (d < best) best = d;
        }
      }
    }
    weights[i] = best >= NEAR_PX ? 0 : Math.min(1, (NEAR_PX - best) / (NEAR_PX - FULL_PX));
  }
  return weights;
};

/** Vertex indices that must stay pinned: route ends + every waypoint. */
const anchorIndices = (route, pts, zoom) => {
  const anchors = new Set([0, pts.length - 1]);
  const stops = Array.isArray(route.waypoints) && route.waypoints.length > 1
    ? route.waypoints
    : [route.points[0], route.points[route.points.length - 1]];
  const safe = stops.filter((stop) => Array.isArray(stop) && Number.isFinite(stop[0]));
  if (safe.length * pts.length > 400000) return [...anchors].sort((a, b) => a - b);
  safe.forEach((stop) => {
    const target = L.CRS.EPSG3857.project(L.latLng(stop[0], stop[1]), zoom);
    let bestIndex = -1;
    let bestDist = Infinity;
    for (let i = 0; i < pts.length; i += 1) {
      const dx = pts[i].x - target.x;
      const dy = pts[i].y - target.y;
      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        bestIndex = i;
      }
    }
    if (bestIndex >= 0) anchors.add(bestIndex);
  });
  return [...anchors].sort((a, b) => a - b);
};

const taper = (weights, anchors) => {
  const out = new Float32Array(weights.length);
  for (let i = 0; i < weights.length; i += 1) {
    let nearest = Infinity;
    for (let a = 0; a < anchors.length; a += 1) {
      const gap = Math.abs(i - anchors[a]);
      if (gap < nearest) nearest = gap;
      if (nearest === 0) break;
    }
    const factor = Math.min(1, nearest / TAPER_STEPS);
    out[i] = weights[i] * factor;
  }
  // soften the ramp so the displaced line stays smooth
  for (let pass = 0; pass < 2; pass += 1) {
    const next = new Float32Array(out.length);
    for (let i = 0; i < out.length; i += 1) {
      const a = out[Math.max(0, i - 1)];
      const b = out[i];
      const c = out[Math.min(out.length - 1, i + 1)];
      next[i] = (a + b + c) / 3;
    }
    out.set(next);
  }
  anchors.forEach((index) => {
    out[index] = 0;
  });
  return out;
};

const shiftPoints = (route, pts, weights, offsetPx, zoom) => {
  const result = new Array(pts.length);
  for (let i = 0; i < pts.length; i += 1) {
    const shift = offsetPx * weights[i];
    if (Math.abs(shift) < 0.05) {
      result[i] = route.points[i];
      continue;
    }
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(next.y - prev.y);
    let ny = next.x - prev.x;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    const moved = L.CRS.EPSG3857.unproject(
      L.point(pts[i].x + nx * shift, pts[i].y + ny * shift),
      zoom,
    );
    result[i] = [moved.lat, moved.lng];
  }
  return result;
};

/**
 * @returns {Map<string, Array<[number, number]>>} routeId -> drawn points.
 * Routes that do not overlap anything are omitted (caller falls back to
 * route.points).
 */
export function buildRouteOffsets(routes, zoom, { spacing = DEFAULT_SPACING } = {}) {
  const empty = new Map();
  if (!Array.isArray(routes) || routes.length < 2 || !Number.isFinite(zoom)) return empty;

  const visible = [];
  let pointCount = 0;
  routes.forEach((route, index) => {
    if (!route || route.visible === false) return;
    if (!Array.isArray(route.points) || route.points.length < 2) return;
    pointCount += route.points.length;
    visible.push({ route, index });
  });
  if (visible.length < 2 || pointCount > MAX_POINTS) return empty;

  const projected = visible.map(({ route }) =>
    route.points.map(([lat, lng]) => L.CRS.EPSG3857.project(L.latLng(lat, lng), zoom)),
  );

  const index = buildGrid(projected);
  if (!index) return empty;

  const result = new Map();
  const order = visible.length - 1;

  visible.forEach(({ route }, i) => {
    const offsetPx = (i - order / 2) * spacing;
    if (Math.abs(offsetPx) < 0.05) return;
    const raw = overlapWeights(projected, i, index);
    let touched = false;
    for (let k = 0; k < raw.length; k += 1) {
      if (raw[k] > 0) {
        touched = true;
        break;
      }
    }
    if (!touched) return;
    const anchors = anchorIndices(route, projected[i], zoom);
    const weights = taper(raw, anchors);
    let any = false;
    for (let k = 0; k < weights.length; k += 1) {
      if (weights[k] > 0.02) {
        any = true;
        break;
      }
    }
    if (!any) return;
    result.set(route.id, shiftPoints(route, projected[i], weights, offsetPx, zoom));
  });

  return result;
}

export default buildRouteOffsets;
