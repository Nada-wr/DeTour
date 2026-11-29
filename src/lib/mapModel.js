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

/** Route kinds: the first route of a document is the original, the rest are detours. */
export const ROUTE_ORIGINAL = "original";
export const ROUTE_DETOUR = "detour";

/**
 * A route's kind. Documents saved before this feature have no `type`, so the
 * index decides: entry 0 is the original, every later entry is a detour.
 */
export const routeTypeOf = (route, index = 0) => {
  if (route?.type === ROUTE_DETOUR) return ROUTE_DETOUR;
  if (route?.type === ROUTE_ORIGINAL) return ROUTE_ORIGINAL;
  return index > 0 ? ROUTE_DETOUR : ROUTE_ORIGINAL;
};

export const isDetourRoute = (route, index = 0) => routeTypeOf(route, index) === ROUTE_DETOUR;

/**
 * Keeps exactly one original route per document and stamps a kind on every
 * route, so the invariant survives deletions, reordering and legacy imports.
 */
export function normalizeRouteTypes(routes = []) {
  let seenOriginal = false;
  return routes.map((route, index) => {
    let type = routeTypeOf(route, index);
    if (type === ROUTE_ORIGINAL) {
      if (seenOriginal) type = ROUTE_DETOUR;
      else seenOriginal = true;
    }
    return route?.type === type ? route : { ...route, type };
  });
}

export const routeTypeLabel = (type, lang) =>
  lang
    ? translate(lang, type === ROUTE_DETOUR ? "替代路線" : "原定路線")
    : tGlobal(type === ROUTE_DETOUR ? "替代路線" : "原定路線");

export const makeRoute = (index, points = [], type = index > 0 ? ROUTE_DETOUR : ROUTE_ORIGINAL) => ({
  id: uid("route"),
  // `type` drives the card badge, the map label and the detour workflow.
  type,
  name:
    type === ROUTE_DETOUR
      ? tGlobal("替代路線 {n}", { n: index + 1 })
      : tGlobal("原定路線"),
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
  // Detour routes remember the worksite they were routed around (null for the
  // original route). Saved with the document so the marker survives reloads.
  works: null,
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
  { id: "cross", label: "叉號", picks: 1, hints: ["點選叉號位置"] },
  { id: "polyline", label: "折線", picks: 0, hints: ["逐點點擊，完成後按「完成圖形」"] },
];

export const shapeKind = (id) => SHAPE_KINDS.find((kind) => kind.id === id) || SHAPE_KINDS[0];

/**
 * Every shape carries a "size" percentage that scales its geometry about its
 * own anchor. Scaling only happens while rendering, so the size slider never
 * rewrites `points`: dragging and resizing stay independent, undo / redo keeps
 * working, and documents saved before this field existed still open correctly.
 */
export const SHAPE_SIZE_MIN = 20;
export const SHAPE_SIZE_MAX = 200;

// Every kind starts at 100%: the cross is a point marker now (a small × pinned
// to one spot), so it shares the same baseline as the dot.
export const shapeSizeDefault = () => 100;

export const shapeSize = (shape) => {
  const value = Number(shape?.size);
  if (Number.isFinite(value) && value > 0) {
    return Math.min(SHAPE_SIZE_MAX, Math.max(SHAPE_SIZE_MIN, value));
  }
  return shapeSizeDefault(shape?.kind);
};

export const shapeScale = (shape) => shapeSize(shape) / 100;

export const makeShape = (kind, points, index = 0) => ({
  id: uid("shape"),
  kind,
  points,
  color: PALETTE[index % PALETTE.length],
  weight: 3,
  opacity: 0.95,
  filled: true,
  visible: true,
  size: shapeSizeDefault(kind),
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

/** Rendered radius — already includes the size slider, so exports match the map. */
export const shapeRadius = (shape) => {
  const points = shapeScaledPoints(shape);
  return points.length > 1 ? distanceMeters(points[0], points[1]) : 0;
};

export function shapeAnchor(shape) {
  const points = shape.points || [];
  if (!points.length) return HK_CENTER;
  // The cross is a single-point marker now, so it anchors on that spot just
  // like the dot does.
  if (shape.kind === "circle" || shape.kind === "point" || shape.kind === "cross") {
    return points[0];
  }
  if (shape.kind === "rect") {
    const [[lat1, lng1], [lat2, lng2]] = points;
    return [(lat1 + lat2) / 2, (lng1 + lng2) / 2];
  }
  // Two-pick strokes (line / arrow) are centred on the box they span, so the
  // caption never lands on top of one of the picked corners.
  if ((shape.kind === "line" || shape.kind === "arrow") && points.length >= 2) {
    const [[lat1, lng1], [lat2, lng2]] = points;
    return [(lat1 + lat2) / 2, (lng1 + lng2) / 2];
  }
  return midPoint(points);
}

/** Shape points with the size slider applied, scaled about the shape anchor. */
export function shapeScaledPoints(shape) {
  const points = (shape?.points ?? []).filter(isLatLng);
  const scale = shapeScale(shape);
  if (!points.length || scale === 1) return points;
  const [anchorLat, anchorLng] = shapeAnchor(shape);
  return points.map(([lat, lng]) => [
    anchorLat + (lat - anchorLat) * scale,
    anchorLng + (lng - anchorLng) * scale,
  ]);
}

/** Where a shape caption sits — follows the user drag when set, like routeLabelPoint. */
export function shapeLabelPoint(shape) {
  if (isLatLng(shape?.labelPos)) return shape.labelPos;
  return shapeAnchor(shape);
}

export function shapeBounds(shape) {
  const [[lat1, lng1], [lat2, lng2]] = shapeScaledPoints(shape);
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
  // The worked example the app seeds on a first visit. Kept 1:1 with
  // "示例：昭信路改道.geojson": three arrow routes (昭信路 closed for works plus
  // the two signed detours), one note on the worksite and a cross marker.
  const mak = (index, name, color, weight, dash, points) => {
    const distance = Math.round(lineLengthKm(points) * 1000);
    return {
      ...makeRoute(index, points),
      name,
      color,
      weight,
      dash,
      distance,
      // Roughly the 43 km/h average the routing engine reports.
      duration: Math.round(distance / 11.9),
    };
  };

  return {
    id: "doc_sample_v3",
    name: "示例：昭信路改道",
    updatedAt: Date.now(),
    view: { center: [22.31535, 114.26708], zoom: 16 },
    routes: [
      mak(
        0,
        "昭信路",
        "#E2603A",
        2,
        "arrow",
        [
          [22.313129, 114.266645], [22.313332, 114.266880], [22.313662, 114.267296], [22.313686, 114.267326],
          [22.313780, 114.267441], [22.313832, 114.267505], [22.313986, 114.267686], [22.314498, 114.268231],
          [22.314669, 114.268413], [22.314949, 114.268685], [22.315073, 114.268812], [22.316199, 114.269889],
          [22.316317, 114.269998], [22.316394, 114.270055], [22.316440, 114.270085], [22.316470, 114.270075],
          [22.316501, 114.270071], [22.316568, 114.270027], [22.316628, 114.269985], [22.316681, 114.269938],
          [22.316816, 114.269787], [22.317005, 114.269566], [22.317039, 114.269523],
        ],
      ),
      mak(
        1,
        "經坑口市中心",
        "#2F6E8F",
        2,
        "arrow",
        [
          [22.313120, 114.266634], [22.313332, 114.266880], [22.313662, 114.267296], [22.313686, 114.267326],
          [22.313780, 114.267441], [22.314436, 114.266652], [22.314586, 114.266473], [22.314600, 114.266456],
          [22.314989, 114.265990], [22.315034, 114.265931], [22.315080, 114.265865], [22.315120, 114.265795],
          [22.315133, 114.265748], [22.315136, 114.265735], [22.315143, 114.265698], [22.315145, 114.265652],
          [22.315140, 114.265611], [22.315125, 114.265555], [22.315099, 114.265491], [22.315057, 114.265415],
          [22.314922, 114.265286], [22.314736, 114.265107], [22.314714, 114.265069], [22.314696, 114.265030],
          [22.314683, 114.264988], [22.314674, 114.264946], [22.314668, 114.264892], [22.314670, 114.264837],
          [22.314679, 114.264784], [22.314695, 114.264733], [22.314717, 114.264684], [22.315024, 114.264320],
          [22.315087, 114.264246], [22.315213, 114.264096], [22.315276, 114.264021], [22.315339, 114.263946],
          [22.315447, 114.263818], [22.315507, 114.263747], [22.315556, 114.263689], [22.315599, 114.263679],
          [22.315661, 114.263665], [22.315668, 114.263664], [22.315708, 114.263660], [22.315769, 114.263659],
          [22.315853, 114.263670], [22.315929, 114.263725], [22.315988, 114.263768], [22.316106, 114.263869],
          [22.316197, 114.263951], [22.316403, 114.264141], [22.316419, 114.264156], [22.316474, 114.264206],
          [22.316506, 114.264238], [22.316597, 114.264326], [22.316723, 114.264445], [22.316837, 114.264554],
          [22.317295, 114.265031], [22.317298, 114.265034], [22.317532, 114.265231], [22.317694, 114.265317],
          [22.317866, 114.265374], [22.318218, 114.265426], [22.318589, 114.265476], [22.318657, 114.265482],
          [22.318684, 114.265485], [22.318771, 114.265493], [22.318837, 114.265504], [22.318932, 114.265514],
          [22.319003, 114.265520], [22.319074, 114.265525], [22.319203, 114.265536], [22.319194, 114.265647],
          [22.319184, 114.265777], [22.319153, 114.266020], [22.319080, 114.266369], [22.318988, 114.266778],
          [22.318979, 114.266820], [22.318891, 114.267107], [22.318800, 114.267322], [22.318748, 114.267430],
          [22.318667, 114.267573], [22.318606, 114.267676], [22.318517, 114.267813], [22.318459, 114.267894],
          [22.318388, 114.267991], [22.318307, 114.268093], [22.318038, 114.268431], [22.317929, 114.268568],
          [22.317603, 114.268979], [22.317530, 114.269072], [22.317456, 114.269164], [22.317433, 114.269194],
          [22.317320, 114.269336], [22.317206, 114.269479], [22.317162, 114.269534], [22.317002, 114.269735],
          [22.316863, 114.269911], [22.316821, 114.269973], [22.316788, 114.270028], [22.316762, 114.270088],
          [22.316732, 114.270173], [22.316709, 114.270254], [22.316711, 114.270293], [22.316706, 114.270332],
          [22.316697, 114.270365], [22.316683, 114.270396], [22.316661, 114.270429], [22.316635, 114.270455],
          [22.316607, 114.270475], [22.316578, 114.270489], [22.316551, 114.270497], [22.316524, 114.270501],
          [22.316497, 114.270501], [22.316460, 114.270494], [22.316435, 114.270484], [22.316431, 114.270483],
          [22.316403, 114.270467], [22.316378, 114.270446], [22.316356, 114.270422], [22.316338, 114.270394],
          [22.316325, 114.270363], [22.316318, 114.270338], [22.316313, 114.270313], [22.316312, 114.270273],
          [22.316318, 114.270233], [22.316330, 114.270195], [22.316349, 114.270160], [22.316373, 114.270130],
          [22.316403, 114.270105], [22.316421, 114.270094], [22.316440, 114.270085], [22.316470, 114.270075],
          [22.316501, 114.270071], [22.316568, 114.270027], [22.316628, 114.269985], [22.316681, 114.269938],
          [22.316816, 114.269787], [22.317005, 114.269566], [22.317048, 114.269511], [22.317064, 114.269491],
        ],
      ),
      mak(
        2,
        "銀澳路只可右轉",
        "#3F7A5A",
        2,
        "arrow",
        [
          [22.314481, 114.266725], [22.313901, 114.267422], [22.313832, 114.267505], [22.313739, 114.267564],
          [22.313713, 114.267534], [22.313606, 114.267400], [22.313245, 114.266943], [22.313213, 114.266906],
          [22.312999, 114.266659], [22.312732, 114.266404], [22.312608, 114.266313], [22.312430, 114.266183],
          [22.312276, 114.266071], [22.312239, 114.266036], [22.312178, 114.265978], [22.312112, 114.265946],
          [22.312064, 114.265926], [22.311987, 114.265898], [22.311910, 114.265865], [22.311871, 114.265869],
          [22.311832, 114.265871], [22.311776, 114.265858], [22.311733, 114.265840], [22.311680, 114.265812],
          [22.311637, 114.265779], [22.311602, 114.265745], [22.311577, 114.265715], [22.311553, 114.265682],
          [22.311533, 114.265642], [22.311511, 114.265587], [22.311492, 114.265488], [22.311493, 114.265451],
          [22.311501, 114.265389], [22.311516, 114.265346], [22.311537, 114.265306], [22.311569, 114.265264],
          [22.311607, 114.265232], [22.311660, 114.265201], [22.311713, 114.265179], [22.311757, 114.265173],
          [22.311811, 114.265174], [22.311865, 114.265185], [22.311917, 114.265204], [22.311957, 114.265228],
          [22.311995, 114.265257], [22.312030, 114.265290], [22.312065, 114.265331], [22.312088, 114.265364],
          [22.312109, 114.265406], [22.312125, 114.265450], [22.312138, 114.265498], [22.312146, 114.265554],
          [22.312149, 114.265596], [22.312168, 114.265673], [22.312193, 114.265744], [22.312222, 114.265803],
          [22.312251, 114.265848], [22.312285, 114.265885], [22.312330, 114.265928], [22.312656, 114.266193],
          [22.312858, 114.266372], [22.313074, 114.266581], [22.313125, 114.266641],
        ],
      ),
    ],
    annotations: [
      {
        ...makeAnnotation([22.314349, 114.268262]),
        text: "維修工程位置",
        color: "#E2603A",
        fontSize: 14,
        rotation: 0,
      },
    ],
    shapes: [
      {
        ...makeShape("cross", [[22.314377, 114.268107]], 0),
        color: "#E2603A",
        weight: 3,
        opacity: 0.95,
        filled: true,
        label: { text: "", show: true, size: 13, color: "#12140F" },
      },
    ],
  };
}

export const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");