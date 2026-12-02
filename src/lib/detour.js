import { tGlobal } from "@/lib/i18n";
import { bearingDeg, distanceMeters } from "./mapModel";
import { planPathBurst } from "./routing";

/**
 * Hard ceiling on one diversion search. The public routing instances can stall
 * for a minute or more under load; past this point the user is told to pick the
 * route by hand instead of watching a spinner.
 */
export const DETOUR_TIMEOUT_MS = 10000;

/**
 * Detour ("替代路線") helpers — corridor + anchor strategy.
 *
 * The user taps a worksite on the original route. We then ask OSRM for a route
 * that follows the original road everywhere except a short corridor around the
 * worksite, where three waypoints (before, beside and after the worksite) push
 * the line out to one side.
 *
 * Three decisions make this reliable on long routes:
 *
 *  1. *Lock anchors.* A long original handed to OSRM as bare stops gets
 *     re-planned down a different arterial, and the result is then rejected for
 *     wandering too far from the original. We now pin the untouched part of the
 *     route with waypoints every DETOUR_ANCHOR_SPACING_M metres, so only the
 *     corridor around the worksite is allowed to move.
 *  2. *A corridor that stays off the road.* The middle waypoint sits beside the
 *     worksite itself. With only the two end waypoints OSRM was free to cut
 *     back across the closed road between them, which is how routes came back
 *     within 30–50 m of the worksite and were rejected.
 *  3. *Short corridors first, one wave at a time.* Candidates are evaluated in
 *     waves of DETOUR_CONCURRENCY and the search stops at the first wave that
 *     yields a valid bypass; the shortest accepted corridor wins, so the
 *     diversion stays as close to the original as the road network allows.
 *     The ladder is: near corridors → single bypass waypoint on 8 bearings × 3
 *     radii ("get round the worksite and come back", the shape that still works
 *     on waterfront, flyovers and one-way pairs) → wide corridors.
 *
 * Nothing here relaxes the safety gates: every returned geometry must keep
 * WORKS_CLEARANCE_M from the worksite everywhere and both endpoints must stay
 * within DETOUR_END_TOLERANCE_M of the original ones. Why each attempt was
 * rejected is recorded for inspection through window.__detourDebug.
 */

/** The no-go circle the detour must stay out of (~60 m radius). */
export const WORKS_RADIUS_M = 60;
/** Every point of the new geometry must be further away than this from the worksite. */
export const WORKS_CLEARANCE_M = 60;
/** A tap further than this from the original route is treated as a mis-tap. */
export const WORKS_SNAP_M = 150;
/** Screen tolerance (CSS px) around the route line that still counts as a tap on it. */
export const WORKS_TAP_PX = 15;
/** The bypass corridor is pushed out by these normal offsets (m), nearest first. */
export const DETOUR_OFFSETS_M = [120, 200, 300, 450, 650, 900, 1200];
/** The corridor spans this far along the original route (m) either side of the worksite. */
export const DETOUR_SPANS_M = [400, 600, 800, 1000];
/** Corridors are also tried tilted off the road normal (waterfront sites). */
export const DETOUR_TILTS_DEG = [0, 45, -45];
/** Offsets up to this size form the first tier (the short, local bypasses). */
export const DETOUR_NEAR_OFFSET_M = 200;
/**
 * Near corridors only use these spans. A 400 m corridor rarely clears the
 * worksite on a real street and a 1000 m one is already a long diversion, so
 * the near tier sticks to the two useful sizes and leaves budget for the
 * fallback and wide tiers.
 */
export const DETOUR_NEAR_SPANS_M = [600, 800];
/** How far the detour may wander off the original route, on top of its own reach. */
export const DETOUR_DEVIATION_SLACK_M = 600;
/** Lock anchors pinning OSRM to the original road outside the corridor. */
export const DETOUR_ANCHOR_SPACING_M = 600;
/** A replacement this much shorter than the original did not bypass anything. */
export const DETOUR_MIN_LENGTH_RATIO = 0.98;
/**
 * Single bypass waypoints: this many radii, nearest last. 300 m is the sweet
 * spot — far enough to reach the next street, close enough that the route does
 * not turn into a tour of the district; 150 m often snaps back to the closed
 * road and 600 m is the wide fallback.
 */
export const DETOUR_FALLBACK_RADII_M = [300, 600, 150];
/** ...on bearings this far apart. */
export const DETOUR_FALLBACK_STEP_DEG = 45;
/** Hard cap on routing calls so a hopeless worksite fails fast instead of hanging. */
export const MAX_DETOUR_REQUESTS = 96;
/** Candidates evaluated together in one wave — OSRM allows a few calls at once. */
export const DETOUR_CONCURRENCY = 4;
/** The replacement may not move the route's endpoints by more than this. */
export const DETOUR_END_TOLERANCE_M = 30;

/** The gates an attempt can fail — the diagnostics name them one by one. */
export const DETOUR_REASONS = {
  corridorInvalid: "corridor-invalid",
  waypointInClearance: "waypoint-in-clearance",
  waypointsInvalid: "waypoints-invalid",
  requestFailed: "request-failed",
  emptyGeometry: "empty-geometry",
  geometryInClearance: "geometry-in-clearance",
  deviationLimit: "deviation-over-limit",
  endpointDrift: "endpoint-drift",
  mileageTooShort: "mileage-not-increased",
};

const DIAG_LIMIT = 10;
const diag = { enabled: false, runs: [] };

/** Turns verbose console output on/off; every run is logged either way. */
export function setDetourDebug(enabled = true) {
  diag.enabled = !!enabled;
  debugTopic();
  return diag.enabled;
}

/** Diagnostics of the most recent runs, newest last. */
export const detourDebugRuns = () => diag.runs.slice();

/**
 * Publishes the diagnostics on `window.__detourDebug` so a console (or an
 * automated check) can read the reasons behind a failed planning run:
 *
 *   window.__detourDebug.last()      // reasons of the newest run
 *   window.__detourDebug.enable()    // also stream runs to the console
 */
function debugTopic() {
  if (typeof window === "undefined") return;
  const handle = window.__detourDebug ?? {};
  handle.enabled = diag.enabled;
  handle.enable = (on = true) => setDetourDebug(on);
  handle.log = () => diag.runs.slice();
  handle.last = () => diag.runs[diag.runs.length - 1] ?? null;
  handle.clear = () => {
    diag.runs.length = 0;
  };
  window.__detourDebug = handle;
}

function recordRun(run) {
  diag.runs.push(run);
  if (diag.runs.length > DIAG_LIMIT) diag.runs.shift();
  debugTopic();
  if (diag.enabled && typeof console !== "undefined") console.debug("[detour]", run);
}

debugTopic();

const isLatLng = (value) =>
  Array.isArray(value) && value.length === 2 && Number.isFinite(value[0]) && Number.isFinite(value[1]);

export const cleanLine = (points = []) => (points ?? []).filter(isLatLng);

const rad = (deg) => (deg * Math.PI) / 180;
const deg = (value) => (value * 180) / Math.PI;

const samePoint = (a, b, meters = 8) => distanceMeters(a, b) <= meters;

/**
 * Closest point on the segment a→b. Works in a locally flat plane, which is
 * accurate to well under a metre at street scale.
 */
function nearestOnSegment(point, a, b) {
  const latScale = 111320;
  const lngScale = 111320 * Math.cos(rad(point[0]));
  const ax = (a[1] - point[1]) * lngScale;
  const ay = (a[0] - point[0]) * latScale;
  const bx = (b[1] - point[1]) * lngScale;
  const by = (b[0] - point[0]) * latScale;
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / lengthSq)) : 0;
  const snapped = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return { point: snapped, t, distance: distanceMeters(point, snapped) };
}

/** Shortest distance (m) from `point` to a polyline. */
export function distanceToLine(point, line = []) {
  const pts = cleanLine(line);
  if (!isLatLng(point) || pts.length === 0) return Infinity;
  if (pts.length === 1) return distanceMeters(point, pts[0]);
  let best = Infinity;
  for (let i = 1; i < pts.length; i += 1) {
    best = Math.min(best, nearestOnSegment(point, pts[i - 1], pts[i]).distance);
    if (best === 0) break;
  }
  return best;
}

/** Snaps a point onto the polyline; returns the projected point plus its segment. */
export function snapToLine(point, line = []) {
  const pts = cleanLine(line);
  if (!isLatLng(point) || pts.length < 2) return null;
  let best = null;
  for (let i = 1; i < pts.length; i += 1) {
    const hit = nearestOnSegment(point, pts[i - 1], pts[i]);
    if (!best || hit.distance < best.distance) {
      best = { ...hit, index: i };
    }
  }
  if (!best) return null;
  return {
    point: best.point,
    index: best.index,
    distance: best.distance,
    offset: distanceMeters(point, best.point),
  };
}

/**
 * Snaps a tap onto the route **in screen space**.
 *
 * Hit testing happens on the projected pixel geometry instead of the SVG path,
 * so a tap anywhere within `tolerancePx` of the drawn line counts — on the
 * stroke, just off the stroke, or in a gap between two vertices. Returns the
 * lat/lng of the nearest point on the line plus that pixel distance.
 */
export function snapToLineOnScreen(map, latlng, line = [], tolerancePx = WORKS_TAP_PX) {
  const pts = cleanLine(line);
  if (!map || !isLatLng(latlng) || pts.length < 2) return null;
  const tap = map.latLngToContainerPoint(latlng);
  let best = null;
  for (let i = 1; i < pts.length; i += 1) {
    const a = map.latLngToContainerPoint(pts[i - 1]);
    const b = map.latLngToContainerPoint(pts[i]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq > 0
      ? Math.min(1, Math.max(0, ((tap.x - a.x) * dx + (tap.y - a.y) * dy) / lengthSq))
      : 0;
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    const distancePx = Math.hypot(tap.x - px, tap.y - py);
    if (!best || distancePx < best.distancePx) {
      best = { distancePx, t, index: i, px, py };
    }
  }
  if (!best || best.distancePx > tolerancePx) return null;
  const a = pts[best.index - 1];
  const b = pts[best.index];
  const point = [a[0] + (b[0] - a[0]) * best.t, a[1] + (b[1] - a[1]) * best.t];
  return {
    point,
    index: best.index,
    distance: distanceMeters(latlng, point),
    distancePx: best.distancePx,
    offset: distanceMeters(latlng, point),
  };
}

/** Moves `point` `meters` away along the given bearing (degrees from north). */
export function offsetPoint(point, bearing, meters) {
  const distance = meters / 6371000;
  const brng = rad(bearing);
  const lat1 = rad(point[0]);
  const lng1 = rad(point[1]);
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(distance) + Math.cos(lat1) * Math.sin(distance) * Math.cos(brng),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(distance) * Math.cos(lat1),
      Math.cos(distance) - Math.sin(lat1) * Math.sin(lat2),
    );
  return [deg(lat2), deg(lng2)];
}

/** Cumulative along-route distance (m) for every vertex of the polyline. */
function arcLengths(line) {
  const out = [0];
  for (let i = 1; i < line.length; i += 1) {
    out.push(out[i - 1] + distanceMeters(line[i - 1], line[i]));
  }
  return out;
}

/** The point `along` metres down the polyline (clamped to both ends). */
function pointAtAlong(line, arcs, along) {
  const total = arcs[arcs.length - 1];
  const target = Math.min(Math.max(along, 0), total);
  let lo = 0;
  let hi = arcs.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (arcs[mid] <= target) lo = mid;
    else hi = mid;
  }
  const span = arcs[hi] - arcs[lo];
  const t = span > 0 ? (target - arcs[lo]) / span : 0;
  return [
    line[lo][0] + (line[hi][0] - line[lo][0]) * t,
    line[lo][1] + (line[hi][1] - line[lo][1]) * t,
  ];
}

/** How far along the polyline `point` sits (m), via its projected snap. */
function alongOf(line, arcs, point) {
  const snap = snapToLine(point, line);
  if (!snap) return 0;
  const base = arcs[Math.max(0, snap.index - 1)] ?? 0;
  return base + distanceMeters(line[snap.index - 1], snap.point);
}

/**
 * Direction of travel of the road at the worksite — sampled ±40 m along the
 * original route. Using the *local* bearing (not the bearing of the whole
 * route) is what makes the normal offsets actually land beside the closed road.
 */
function localHeading(line, arcs, along, sample = 40) {
  const back = pointAtAlong(line, arcs, along - sample);
  const ahead = pointAtAlong(line, arcs, along + sample);
  if (!samePoint(back, ahead, 4)) return bearingDeg(back, ahead);
  const snap = snapToLine(pointAtAlong(line, arcs, along), line);
  if (snap && snap.index > 1) return bearingDeg(line[snap.index - 2], line[snap.index - 1]);
  return 90;
}

/**
 * Lock anchors along the untouched part of the original route.
 *
 * Waypoints every DETOUR_ANCHOR_SPACING_M metres pin OSRM to the original road,
 * which is what stops a long route from being re-planned down a different
 * arterial. Returns points strictly after `from`, up to and including `to`.
 */
function anchorsBetween(line, arcs, from, to, spacing = DETOUR_ANCHOR_SPACING_M) {
  const total = arcs[arcs.length - 1];
  const start = Math.min(Math.max(from, 0), total);
  const end = Math.min(Math.max(to, 0), total);
  const gap = end - start;
  if (gap <= spacing * 0.25) return [];
  const count = Math.min(24, Math.max(1, Math.round(gap / spacing)));
  const out = [];
  for (let index = 1; index <= count; index += 1) {
    out.push(pointAtAlong(line, arcs, start + (gap * index) / count));
  }
  return out;
}

/**
 * Candidate bypass corridors around the worksite.
 *
 * Each candidate is three waypoints pushed `offset` metres sideways from the
 * original route, on the same side: `span` metres before the worksite, beside
 * the worksite itself, and `span` metres after it. OSRM is then asked to route
 * the original stops *through that corridor*. The middle waypoint matters — with
 * only the two end waypoints OSRM is free to cut back across the closed road
 * between them, which is how a "bypass" came back within 30–50 m of the
 * worksite. One waypoint alone is worse still: OSRM dives straight back onto
 * the closed road right after it.
 *
 * The corridor deliberately carries no on-route anchors between its waypoints:
 * an anchor on the closed road makes OSRM rejoin it through the nearest lane, a
 * few metres from the worksite. Anchors are only used *outside* the corridor
 * (see buildLegs).
 */
export function detourCandidates(site, line = []) {
  const pts = cleanLine(line);
  if (!isLatLng(site) || pts.length < 2) return [];
  const arcs = arcLengths(pts);
  const total = arcs[arcs.length - 1];
  const along = alongOf(pts, arcs, site);

  const out = [];
  const seen = new Set();
  const headingSite = localHeading(pts, arcs, along);
  DETOUR_OFFSETS_M.forEach((offset) => {
    DETOUR_SPANS_M.forEach((span) => {
      // A corridor whose sideways reach dwarfs its length is a spike off the
      // road rather than a bypass — the single-waypoint fallback already covers
      // that shape, so drop it here and keep the search small.
      if (offset > span * 1.2) return;
      if (offset <= DETOUR_NEAR_OFFSET_M && !DETOUR_NEAR_SPANS_M.includes(span)) return;
      // Clamp rather than drop: on a short route a 1000 m corridor still has to
      // be usable, it simply becomes asymmetric around the worksite.
      const back = Math.max(60, Math.min(along - span, total - 120));
      const ahead = Math.min(total - 60, Math.max(along + span, 120));
      if (ahead - back < 200) return;
      const latchBack = pointAtAlong(pts, arcs, back);
      const latchAhead = pointAtAlong(pts, arcs, ahead);
      const headingBack = localHeading(pts, arcs, back);
      const headingAhead = localHeading(pts, arcs, ahead);
      [-1, 1].forEach((side) => {
        // Tilted corridors exist for waterfront sites whose road normal points
        // out to sea; the plain (untilted) corridor is always tried first.
        DETOUR_TILTS_DEG.forEach((tilt) => {
          const lat1 = offsetPoint(latchBack, headingBack + side * 90 + tilt, offset);
          // A waypoint beside the worksite itself keeps the middle of the bypass
          // off the closed road: with only the two end waypoints OSRM is free to
          // cut back across the worksite between them, which is how a route came
          // back within 30–50 m of it on long arterial worksites.
          const mid = offsetPoint(site, headingSite + side * 90 + tilt, offset);
          const lat2 = offsetPoint(latchAhead, headingAhead + side * 90 + tilt, offset);
          const points = [lat1, mid, lat2];
          if (points.some((point) => distanceMeters(site, point) <= WORKS_CLEARANCE_M)) return;
          // A waypoint that folds back onto the closed road would only reproduce
          // the original geometry — drop such corridors up front.
          if (points.some((point) => distanceToLine(point, pts) < offset * 0.4)) return;
          const key = `${offset}|${span}|${side}|${tilt}`;
          if (seen.has(key)) return;
          seen.add(key);
          out.push({ kind: "corridor", points, offset, side, tilt, span, along, back, ahead });
        });
      });
    });
  });
  return out;
}

/**
 * Last-resort candidates: one bypass waypoint, 8 bearings × 3 radii.
 *
 * These make no attempt to run parallel to the closed road — they only ask OSRM
 * to get round the worksite and come back. That is the shape that still works
 * where the corridor geometry cannot be placed at all (waterfront, flyovers,
 * one-way pairs, junctions).
 */
export function detourFallbackCandidates(site) {
  if (!isLatLng(site)) return [];
  const out = [];
  DETOUR_FALLBACK_RADII_M.forEach((radius) => {
    for (let bearing = 0; bearing < 360; bearing += DETOUR_FALLBACK_STEP_DEG) {
      out.push({
        kind: "fallback",
        points: [offsetPoint(site, bearing, radius)],
        radius,
        bearing,
        span: Math.max(radius, 250),
      });
    }
  });
  return out;
}

/**
 * The stops to hand to OSRM: original stops before the corridor, lock anchors
 * along the untouched road, the bypass waypoints, anchors again, then the rest.
 *
 * `dropped` counts original stops that sit inside the closed stretch — a bypass
 * cannot serve a stop that is standing on the worksite.
 */
function buildLegs({ stops, stopAlong, line, arcs, along, candidate }) {
  const total = arcs[arcs.length - 1];
  const span = candidate.span ?? 0;
  const back = Math.max(0, Math.min(total, along - span));
  const ahead = Math.max(0, Math.min(total, along + span));
  const legs = [];
  const push = (point) => {
    if (!isLatLng(point)) return;
    if (legs.length && samePoint(legs[legs.length - 1], point, 12)) return;
    legs.push(point);
  };
  let lastBefore = 0;
  let dropped = 0;
  stops.forEach((stop, index) => {
    const at = stopAlong[index];
    if (at <= back) {
      push(stop);
      lastBefore = Math.max(lastBefore, at);
    } else if (at < ahead) {
      dropped += 1;
    }
  });
  anchorsBetween(line, arcs, lastBefore, back).forEach(push);
  (candidate.points ?? []).forEach(push);
  anchorsBetween(line, arcs, ahead, total).forEach(push);
  stops.forEach((stop, index) => {
    if (stopAlong[index] >= ahead) push(stop);
  });
  return { legs, dropped };
}

/**
 * Plans a detour around `works` for the original route.
 *
 * Candidates are tried tier by tier (nearest normal offset first): a candidate is
 * only accepted when every returned geometry point is more than
 * WORKS_CLEARANCE_M from the worksite *and* both endpoints stay within
 * DETOUR_END_TOLERANCE_M of the original route's endpoints. Inside the first
 * tier that succeeds the shortest route wins; one further tier is compared too,
 * so a wider-but-shorter corridor can still win. All candidates failing throws a
 * "draw it manually" error carrying the snapped worksite.
 */
async function planDetourCore({ stops, geometry, works, signal } = {}) {
  const cleanStops = cleanLine(stops);
  const line = cleanLine(geometry?.length ? geometry : cleanStops);
  if (cleanStops.length < 2 || line.length < 2) {
    throw new Error(tGlobal("原定路線尚未完成，無法產生替代路線"));
  }
  if (!isLatLng(works)) {
    const error = new Error(tGlobal("請先點選工程位置"));
    error.code = "TAP";
    throw error;
  }

  const snapped = snapToLine(works, line);
  if (!snapped || snapped.offset > WORKS_SNAP_M) {
    const error = new Error(tGlobal("請在原定路線上點選工程位置"));
    error.code = "TAP";
    throw error;
  }

  const site = snapped.point;
  const arcs = arcLengths(line);
  const stopsOnLine = cleanStops.map((stop) => alongOf(line, arcs, stop));
  const along = alongOf(line, arcs, site);
  const candidates = detourCandidates(site, line);
  if (!candidates.length) {
    const error = new Error(tGlobal("無法自動規劃替代路線，請手動繪製"));
    error.code = "ROUTE";
    error.works = site;
    throw error;
  }

  const state = { requests: 0, reasons: [] };
  const fail = (candidate, reason) => {
    if (state.reasons.length < 20) {
      state.reasons.push(
        `${candidate.offset ?? candidate.radius}/${candidate.span}/${candidate.side ?? candidate.bearing}: ${reason}`,
      );
    }
    return null;
  };
  const baseDistance = arcs[arcs.length - 1];

  /** Longest detour we are willing to call a bypass of this route. */
  const deviationLimit = (candidate) => candidate.offset * 2 + DETOUR_DEVIATION_SLACK_M;

  const attempt = async (candidate) => {
    if (signal?.aborted) return fail(candidate, "aborted");
    if (!(candidate.points?.length > 0)) return fail(candidate, "no points");
    if (candidate.points.some((point) => distanceMeters(site, point) <= WORKS_CLEARANCE_M))
      return fail(candidate, "bypass point inside worksite");
    const { legs } = buildLegs({ stops: cleanStops, stopAlong: stopsOnLine, line, arcs, along, candidate });
    if (legs.length < 3) return fail(candidate, `only ${legs.length} legs`);
    state.requests += 1;
    try {
      const path = await planPathBurst(legs, { signal });
      const points = cleanLine(path.points);
      if (points.length < 2) return fail(candidate, "empty path");
      const limit = deviationLimit(candidate);
      // Anchors pin the untouched road, so only the corridor's neighbourhood can
      // move. Measuring every vertex of a long route against the whole original
      // line is quadratic, and that check was most of the search's cost.
      const nearLimit =
        candidate.kind === "corridor"
          ? Math.max((candidate.span ?? 0) * 2 + limit, 2000)
          : Infinity;
      let clearance = Infinity;
      let deviation = 0;
      for (let index = 0; index < points.length; index += 1) {
        const point = points[index];
        const away = distanceMeters(site, point);
        if (away < clearance) clearance = away;
        if (clearance <= WORKS_CLEARANCE_M) return fail(candidate, `clearance ${Math.round(clearance)}m`);
        // Sampling is plenty: the check only guards against "detours" that
        // wander several streets away, not against centimetre precision.
        if (index % 2 === 0 && away <= nearLimit) {
          const off = distanceToLine(point, line);
          if (off > deviation) deviation = off;
          if (deviation > limit) return fail(candidate, `deviation ${Math.round(deviation)}m > ${Math.round(limit)}m`);
        }
      }
      const startGap = distanceMeters(points[0], cleanStops[0]);
      const endGap = distanceMeters(points[points.length - 1], cleanStops[cleanStops.length - 1]);
      if (startGap > DETOUR_END_TOLERANCE_M || endGap > DETOUR_END_TOLERANCE_M)
        return fail(candidate, `endpoints ${Math.round(startGap)}/${Math.round(endGap)}m`);
      // A "replacement" as long as the original did not actually bypass anything.
      if (path.distance < baseDistance * DETOUR_MIN_LENGTH_RATIO + 30) return fail(candidate, "no real gain");
      return {
        points,
        distance: path.distance,
        duration: path.duration,
        clearance,
        deviation,
        startGap,
        endGap,
        offsetMeters: candidate.offset,
        side: candidate.side,
        spanMeters: candidate.span,
      };
    } catch {
      // A failed request (no road, timeout, OSRM refusal) is just a lost candidate.
      return fail(candidate, "no route from OSRM");
    }
  };

  const tierOf = (candidate) => (candidate.offset <= DETOUR_NEAR_OFFSET_M ? 0 : 1);
  // Shortest corridor first: it gives the shortest diversion, and the wave
  // runner stops at the first wave that produces one. Tilted variants come
  // after the plain corridor at the same size.
  const byCorridorSize = (a, b) =>
    a.span - b.span ||
    a.offset - b.offset ||
    Math.abs(a.tilt) - Math.abs(b.tilt) ||
    a.side - b.side;
  const nearCandidates = candidates.filter((candidate) => tierOf(candidate) === 0).sort(byCorridorSize);
  const wideCandidates = candidates.filter((candidate) => tierOf(candidate) === 1).sort(byCorridorSize);

  /**
   * Evaluates a tier in waves of DETOUR_CONCURRENCY and stops at the first wave
   * that yields an accepted bypass (its shortest candidate wins). The previous
   * runner evaluated a whole tier before choosing — up to 120 candidates, which
   * never fitted in the timeout, so a worksite whose first corridors failed
   * simply reported "no route" while wider ones were still queued.
   */
  const runTier = async (list, budget = MAX_DETOUR_REQUESTS) => {
    const wins = [];
    for (let start = 0; start < list.length; start += DETOUR_CONCURRENCY) {
      if (state.requests >= budget || signal?.aborted) break;
      const wave = list.slice(start, start + Math.min(DETOUR_CONCURRENCY, budget - state.requests));
      const results = await Promise.all(wave.map(attempt));
      results.forEach((result) => {
        if (result) wins.push(result);
      });
      if (wins.length) break;
    }
    wins.sort((a, b) => a.distance - b.distance);
    return wins[0] ?? null;
  };

  // Ladder: the short local corridors first, then the single-waypoint bypass,
  // then the wide corridors. The single-waypoint shape is the one that still
  // works where the corridor geometry does not fit at all (waterfront, flyovers,
  // one-way pairs), and it needs a quarter of the calls the wide tier does — so
  // it gets its turn before the wide corridors can eat the whole budget.
  let best = nearCandidates.length ? await runTier(nearCandidates) : null;
  if (!best) {
    const fallbacks = detourFallbackCandidates(site)
      .map((candidate) => ({ ...candidate, offset: candidate.radius, side: 0 }))
      .sort(
        (a, b) =>
          DETOUR_FALLBACK_RADII_M.indexOf(a.radius) - DETOUR_FALLBACK_RADII_M.indexOf(b.radius) ||
          a.bearing - b.bearing,
      );
    best = await runTier(fallbacks);
  }
  if (!best && wideCandidates.length) best = await runTier(wideCandidates);

  if (!best) {
    recordRun({ works: site, requests: state.requests, accepted: false, reasons: state.reasons });
    const error = new Error(tGlobal("無法自動規劃替代路線，請手動繪製"));
    error.code = "ROUTE";
    error.works = site;
    error.requests = state.requests;
    error.reasons = state.reasons;
    throw error;
  }

  recordRun({
    works: site,
    requests: state.requests,
    accepted: true,
    offset: best.offsetMeters,
    span: best.spanMeters,
    side: best.side,
    clearance: best.clearance,
    deviation: best.deviation,
    reasons: state.reasons,
  });
  return { ...best, works: site, requests: state.requests };
}

/**
 * Public entry point. The search is capped at DETOUR_TIMEOUT_MS: once that
 * passes, every in-flight routing request is aborted and a TIMEOUT error is
 * thrown so the caller can ask the user to draw the route by hand. Without the
 * cap a stalled routing service simply hung the spinner forever.
 */
export async function planDetour({ stops, geometry, works, timeoutMs = DETOUR_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  let timer = null;
  // The race is the guarantee: even if a stalled request ignores the abort the
  // caller still gets an answer at the deadline instead of a hung spinner.
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      const timeout = new Error(tGlobal("規劃失敗 ，請手動選擇。"));
      timeout.code = "TIMEOUT";
      reject(timeout);
    }, timeoutMs);
  });
  try {
    return await Promise.race([
      planDetourCore({ stops, geometry, works, signal: controller.signal }),
      deadline,
    ]);
  } catch (error) {
    // An abort that is not the deadline is still surfaced as a plain failure.
    if (controller.signal.aborted && error?.code !== "TIMEOUT") {
      const timeout = new Error(tGlobal("規劃失敗 ，請手動選擇。"));
      timeout.code = "TIMEOUT";
      throw timeout;
    }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Text shown when the detour cannot be produced — never leave a silent empty route. */
export const detourFailureMessage = (error) =>
  error?.message && error.message.length < 120
    ? error.message
    : tGlobal("無法產生替代路線，請檢查網絡後重試");
