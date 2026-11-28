import { tGlobal, translate } from "@/lib/i18n";

export const PALETTE = [
  "#E2603A",
  "#D9A03A",
  "#3F7A5A",
  "#2F6E8F",
  "#6E5AA8",
  "#B23A48",
  "#12140F",
  "#8A8F7E",
];

export const DASH_PRESETS = [
  { id: "solid", label: "實線", dash: null, cap: "round" },
  { id: "dash", label: "長虛線", dash: "22 14", cap: "butt" },
  { id: "dot", label: "點線", dash: "2 10", cap: "round" },
  { id: "dashdot", label: "點劃線", dash: "24 10 3 10", cap: "butt" },
  { id: "arrow", label: "箭頭線", dash: null, cap: "round", arrows: true },
];

export const dashArrayFor = (id) =>
  (DASH_PRESETS.find((d) => d.id === id) || DASH_PRESETS[0]).dash;

/** Butt caps keep dashes reading as separate strokes instead of one blob. */
export const dashCapFor = (id) =>
  (DASH_PRESETS.find((d) => d.id === id) || DASH_PRESETS[0]).cap || "round";

/** "Arrow line": a plain stroke with direction arrows painted along it. */
export const dashHasArrows = (id) => id === "arrow";

export const HK_CENTER = [22.355, 114.135];

export const uid = (prefix) =>
  `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

export const makeRoute = (index, points = []) => ({
  id: uid("route"),
  name: tGlobal("改道方案 {n}", { n: index + 1 }),
  color: PALETTE[index % PALETTE.length],
  weight: 5,
  dash: "solid",
  opacity: 0.92,
  showLabel: true,
  visible: true,
  points,
  // waypoints = the stops the user actually clicked (start / mid stops / end).
  // points   = the road-following geometry returned by OSRM.
  waypoints: points.length > 1 ? [points[0], points[points.length - 1]] : [...points],
  labelPos: null,
});

const isLatLng = (value) =>
  Array.isArray(value) && value.length === 2 && Number.isFinite(value[0]) && Number.isFinite(value[1]);

/** Stops of a route, falling back to the geometry endpoints for legacy data. */
export function routeWaypoints(route) {
  const list = (route?.waypoints ?? []).filter(isLatLng);
  if (list.length >= 2) return list;
  const pts = route?.points ?? [];
  if (pts.length >= 2) return [pts[0], pts[pts.length - 1]];
  return list.length ? list : pts.filter(isLatLng).slice(0, 1);
}

/** Where the route name label sits — follows the user drag when set. */
export function routeLabelPoint(route) {
  if (isLatLng(route?.labelPos)) return route.labelPos;
  return midPoint(route?.points ?? []);
}

/** Mid point of every leg, used for the "insert a stop here" buttons. */
export function routeLegMidpoints(route) {
  const waypoints = routeWaypoints(route);
  const pts = (route?.points ?? []).filter(isLatLng);
  if (waypoints.length < 2) return [];

  if (pts.length < 2) {
    return waypoints.slice(1).map((point, index) => ({
      index: index + 1,
      at: [
        (waypoints[index][0] + point[0]) / 2,
        (waypoints[index][1] + point[1]) / 2,
      ],
    }));
  }

  const nearest = waypoints.map((waypoint) => {
    let best = 0;
    let bestDistance = Infinity;
    pts.forEach((point, index) => {
      const distance = segmentKm(waypoint, point);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    });
    return best;
  });

  const out = [];
  for (let i = 0; i < waypoints.length - 1; i += 1) {
    const from = nearest[i];
    const to = nearest[i + 1];
    const at =
      to > from
        ? pts[Math.floor((from + to) / 2)]
        : [
            (waypoints[i][0] + waypoints[i + 1][0]) / 2,
            (waypoints[i][1] + waypoints[i + 1][1]) / 2,
          ];
    out.push({ index: i + 1, at });
  }
  return out;
}

export const makeAnnotation = ([lat, lng]) => ({
  id: uid("note"),
  text: tGlobal("新註解"),
  lat,
  lng,
  fontSize: 15,
  color: "#12140F",
  rotation: 0,
  autoScale: true,
  visible: true,
});

export const SHAPE_KINDS = [
  { id: "circle", label: "圓形", picks: 2, hints: ["點選圓心", "點選圓的半徑"] },
  { id: "rect", label: "方形", picks: 2, hints: ["點選一個角", "點選對角"] },
  { id: "point", label: "標點", picks: 1, hints: ["點選標示位置"] },
  { id: "arrow", label: "箭頭", picks: 2, hints: ["點選箭頭起點", "點選箭頭指向"] },
  { id: "line", label: "直線", picks: 2, hints: ["點選起點", "點選終點"] },
  { id: "cross", label: "叉號", picks: 2, hints: ["點選叉號一端", "點選叉號對角"] },
  { id: "polyline", label: "折線", picks: 0, hints: ["逐點點擊，完成後按「完成圖形」"] },
];

export const shapeKind = (id) => SHAPE_KINDS.find((kind) => kind.id === id) || SHAPE_KINDS[0];

export const makeShape = (kind, points, index = 0) => ({
  id: uid("shape"),
  kind,
  points,
  color: PALETTE[index % PALETTE.length],
  weight: 3,
  opacity: 0.95,
  filled: true,
  visible: true,
  label: { text: "", show: true, size: 13, color: "#12140F" },
  labelPos: null,
});

const R = 6371;
const rad = (d) => (d * Math.PI) / 180;

function segmentKm([lat1, lng1], [lat2, lng2]) {
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function lineLengthKm(points = []) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += segmentKm(points[i - 1], points[i]);
  }
  return total;
}

export function midPoint(points = []) {
  if (points.length < 2) return points[0] || HK_CENTER;
  const total = lineLengthKm(points);
  if (!total) return points[0];
  let acc = 0;
  for (let i = 1; i < points.length; i += 1) {
    acc += segmentKm(points[i - 1], points[i]);
    if (acc >= total / 2) return points[i];
  }
  return points[points.length - 1];
}

export const distanceMeters = (a, b) => segmentKm(a, b) * 1000;

/** On-screen scale helper (Web Mercator, 256 px tiles). */
export const metersPerPixel = (lat, zoom) =>
  (156543.03392 * Math.cos(rad(lat || 22.3))) / 2 ** (zoom || 12);

/** Initial bearing between two coordinates, degrees clockwise from north. */
export function bearingDeg([lat1, lng1], [lat2, lng2]) {
  const y = Math.sin(rad(lng2 - lng1)) * Math.cos(rad(lat2));
  const x =
    Math.cos(rad(lat1)) * Math.sin(rad(lat2)) -
    Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lng2 - lng1));
  return (Math.atan2(y, x) * 180) / Math.PI;
}

/**
 * Head positions for the "arrow line" style: every `spacingPx` screen pixels
 * along the polyline, each carrying the direction of travel. Spacing is
 * screen-based, so the arrows keep the same rhythm at every zoom level and in
 * the PNG / PDF exporters (which reuse the live zoom).
 */
export function arrowHeadsAlong(points = [], { zoom = 14, spacingPx = 92 } = {}) {
  const pts = (points || []).filter(isLatLng);
  if (pts.length < 2) return [];
  const step = Math.max(45, spacingPx * metersPerPixel(pts[0][0], zoom));
  const out = [];
  let travelled = 0;
  // Start just under one full step in so short routes still get an arrow.
  let nextAt = step * 0.8;
  for (let i = 1; i < pts.length; i += 1) {
    const seg = segmentKm(pts[i - 1], pts[i]) * 1000;
    if (!seg) continue;
    while (nextAt <= travelled + seg) {
      const t = (nextAt - travelled) / seg;
      const a = pts[i - 1];
      const b = pts[i];
      out.push({
        at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        bearing: bearingDeg(a, b),
      });
      nextAt += step;
    }
    travelled += seg;
  }
  return out;
}

export const shapeRadius = (shape) =>
  shape.points?.length > 1 ? distanceMeters(shape.points[0], shape.points[1]) : 0;

export function shapeAnchor(shape) {
  const points = shape.points || [];
  if (!points.length) return HK_CENTER;
  if (shape.kind === "circle" || shape.kind === "point") return points[0];
  if (shape.kind === "rect") {
    const [[lat1, lng1], [lat2, lng2]] = points;
    return [(lat1 + lat2) / 2, (lng1 + lng2) / 2];
  }
  // Two-pick strokes (line / arrow / cross) are centred on the box they span,
  // so the caption never lands on top of one of the picked corners.
  if (
    (shape.kind === "line" || shape.kind === "arrow" || shape.kind === "cross") &&
    points.length >= 2
  ) {
    const [[lat1, lng1], [lat2, lng2]] = points;
    return [(lat1 + lat2) / 2, (lng1 + lng2) / 2];
  }
  return midPoint(points);
}

/**
 * A "cross" (×) is drawn inside the box spanned by its two picked corners:
 * both diagonals, so the two strokes always cross at the centre.
 */
export function crossSegments(shape) {
  const points = (shape?.points ?? []).filter(isLatLng);
  if (points.length < 2) return [];
  const [[lat1, lng1], [lat2, lng2]] = points;
  return [
    [
      [lat1, lng1],
      [lat2, lng2],
    ],
    [
      [lat1, lng2],
      [lat2, lng1],
    ],
  ];
}

/** Where a shape caption sits — follows the user drag when set, like routeLabelPoint. */
export function shapeLabelPoint(shape) {
  if (isLatLng(shape?.labelPos)) return shape.labelPos;
  return shapeAnchor(shape);
}

export function shapeBounds(shape) {
  const [[lat1, lng1], [lat2, lng2]] = shape.points;
  return [
    [Math.min(lat1, lat2), Math.min(lng1, lng2)],
    [Math.max(lat1, lat2), Math.max(lng1, lng2)],
  ];
}

export const translateShape = (shape, dLat, dLng) => ({
  ...shape,
  points: (shape.points || []).map(([lat, lng]) => [lat + dLat, lng + dLng]),
  // A caption the user dragged away stays pinned to the shape, so move it too.
  labelPos: isLatLng(shape.labelPos)
    ? [shape.labelPos[0] + dLat, shape.labelPos[1] + dLng]
    : shape.labelPos ?? null,
});

export const routeDistanceKm = (route) =>
  typeof route.distance === "number" && route.distance > 0
    ? route.distance / 1000
    : lineLengthKm(route.points);

export function formatDuration(seconds, lang) {
  if (!seconds) return "";
  const mins = Math.max(1, Math.round(seconds / 60));
  const key = mins < 60 ? "{n} 分鐘" : "{h} 小時 {m} 分";
  const vars =
    mins < 60 ? { n: mins } : { h: Math.floor(mins / 60), m: mins % 60 };
  // Pass lang during render so the label follows the active UI language.
  return lang ? translate(lang, key, vars) : tGlobal(key, vars);
}

export const emptyDoc = (name = tGlobal("未命名地圖")) => ({
  id: uid("doc"),
  name,
  updatedAt: Date.now(),
  view: { center: HK_CENTER, zoom: 12 },
  routes: [],
  annotations: [],
  shapes: [],
});

export function sampleDoc() {
  const mak = (index, name, color, weight, dash, points, distance, duration) => ({
    ...makeRoute(index, points),
    name,
    color,
    weight,
    dash,
    distance,
    duration,
  });

  return {
    id: "doc_sample_v2",
    name: "彌敦道工程 · 改道方案",
    updatedAt: Date.now(),
    view: { center: [22.3195, 114.1685], zoom: 15 },
    routes: [
      mak(
        0,
        "主要改道 · 經洗衣街",
        "#E2603A",
        5,
        "solid",
        [
          [22.31185, 114.17063],
          [22.31188, 114.17029],
          [22.31277, 114.16963],
          [22.3127, 114.16922],
          [22.31266, 114.16899],
          [22.31253, 114.16825],
          [22.31245, 114.16788],
          [22.31239, 114.16738],
          [22.31237, 114.16723],
          [22.31242, 114.16706],
          [22.31464, 114.16675],
          [22.31578, 114.16656],
          [22.31681, 114.16639],
          [22.31748, 114.16628],
          [22.31858, 114.16609],
          [22.31891, 114.16602],
          [22.31997, 114.1658],
          [22.32023, 114.16575],
          [22.32057, 114.16568],
          [22.3211, 114.16558],
          [22.32187, 114.16541],
          [22.32245, 114.16527],
          [22.32277, 114.16523],
          [22.32325, 114.16513],
          [22.32361, 114.16506],
          [22.32503, 114.16478],
          [22.32568, 114.16419],
          [22.3259, 114.16426],
          [22.32621, 114.16454],
          [22.32638, 114.16516],
          [22.32641, 114.16581],
          [22.32642, 114.16616],
          [22.32645, 114.16689],
          [22.32648, 114.16749],
          [22.32649, 114.16774],
          [22.32647, 114.16803],
          [22.32649, 114.16853],
          [22.32534, 114.16876],
          [22.32533, 114.16906],
          [22.32538, 114.16933],
          [22.32603, 114.16919],
        ],
        2757,
        231,
      ),
      mak(
        1,
        "備用改道 · 經新填地街",
        "#2F6E8F",
        4,
        "dash",
        [
          [22.31185, 114.17063],
          [22.31088, 114.17056],
          [22.31092, 114.17101],
          [22.3114, 114.17092],
          [22.3117, 114.17086],
          [22.31286, 114.17063],
          [22.31315, 114.17058],
          [22.31386, 114.17043],
          [22.31429, 114.17034],
          [22.31487, 114.17023],
          [22.31536, 114.17012],
          [22.31593, 114.17],
          [22.3165, 114.16989],
          [22.31681, 114.16982],
          [22.31741, 114.1697],
          [22.31793, 114.1696],
          [22.31823, 114.16953],
          [22.31854, 114.16947],
          [22.31914, 114.16935],
          [22.31921, 114.16882],
          [22.31932, 114.16869],
          [22.32059, 114.16844],
          [22.32077, 114.16869],
          [22.32084, 114.16911],
          [22.32094, 114.16963],
          [22.32107, 114.17019],
          [22.32115, 114.17061],
          [22.32125, 114.1712],
          [22.32235, 114.17107],
          [22.3238, 114.17077],
          [22.32426, 114.17024],
          [22.32417, 114.16968],
          [22.3243, 114.16953],
          [22.32487, 114.16944],
          [22.32538, 114.16933],
          [22.32603, 114.16919],
        ],
        2329,
        231,
      ),
    ],
    annotations: [
      {
        ...makeAnnotation([22.3193, 114.1694]),
        text: "工程封閉 · 亞皆老街口",
        color: "#B23A48",
        fontSize: 14,
        rotation: -4,
      },
      {
        ...makeAnnotation([22.31185, 114.17063]),
        text: "改道起點",
        fontSize: 13,
      },
      {
        ...makeAnnotation([22.32603, 114.16919]),
        text: "改道終點",
        fontSize: 13,
      },
    ],
    shapes: [],
  };
}

export const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");