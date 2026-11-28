import { emptyDoc } from "./mapModel";

/**
 * Whole-document JSON snapshot (`.wayline.json`).
 *
 * One file carries everything a document needs — routes with their stops and
 * styling, shapes, text annotations and the saved view — so a map can be moved
 * between machines or restored after a reset without losing labels.
 */

const SNAPSHOT_KIND = "wayline-snapshot";
const SNAPSHOT_VERSION = 1;

const newId = (prefix) =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const snapshotFileName = (doc) => {
  const base = String(doc?.name || "wayline")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .slice(0, 60);
  return `${base || "wayline"}.wayline.json`;
};

export const docToSnapshot = (doc) =>
  JSON.stringify(
    {
      kind: SNAPSHOT_KIND,
      version: SNAPSHOT_VERSION,
      app: "de-tour",
      exportedAt: new Date().toISOString(),
      doc,
    },
    null,
    2,
  );

const isPoint = (point) =>
  Array.isArray(point) &&
  point.length >= 2 &&
  Number.isFinite(Number(point[0])) &&
  Number.isFinite(Number(point[1]));

const num = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback);

const cleanPoints = (points) =>
  Array.isArray(points) ? points.filter(isPoint).map((point) => [Number(point[0]), Number(point[1])]) : [];

const cleanRoute = (route, index) => {
  const points = cleanPoints(route?.points);
  const waypoints = cleanPoints(route?.waypoints);
  return {
    id: typeof route?.id === "string" && route.id ? route.id : newId("route"),
    name: typeof route?.name === "string" ? route.name : `Route ${index + 1}`,
    color: typeof route?.color === "string" ? route.color : "#2F6B4F",
    weight: num(route?.weight, 4),
    opacity: num(route?.opacity, 0.95),
    dash: route?.dash ?? "solid",
    visible: route?.visible !== false,
    showLabel: route?.showLabel !== false,
    distance: route?.distance ?? null,
    duration: route?.duration ?? null,
    points: points.length > 1 ? points : [],
    waypoints: waypoints.length ? waypoints : points,
    labelPos: isPoint(route?.labelPos) ? [Number(route.labelPos[0]), Number(route.labelPos[1])] : null,
  };
};

const cleanShape = (shape, index) => {
  const points = cleanPoints(shape?.points);
  return {
    id: typeof shape?.id === "string" && shape.id ? shape.id : newId("shape"),
    kind: typeof shape?.kind === "string" ? shape.kind : "polyline",
    points,
    color: typeof shape?.color === "string" ? shape.color : "#2F6B4F",
    weight: num(shape?.weight, 3),
    opacity: num(shape?.opacity, 0.95),
    filled: shape?.filled !== false,
    visible: shape?.visible !== false,
    dash: shape?.dash ?? "solid",
    label: {
      text: typeof shape?.label?.text === "string" ? shape.label.text : "",
      show: shape?.label?.show !== false,
      size: num(shape?.label?.size, 13),
      color: typeof shape?.label?.color === "string" ? shape.label.color : "#12140F",
    },
    name: typeof shape?.name === "string" ? shape.name : `Shape ${index + 1}`,
    labelPos: isPoint(shape?.labelPos)
      ? [Number(shape.labelPos[0]), Number(shape.labelPos[1])]
      : null,
  };
};

const cleanAnnotation = (note, index) => ({
  id: typeof note?.id === "string" && note.id ? note.id : newId("anno"),
  text: typeof note?.text === "string" ? note.text : `Note ${index + 1}`,
  lat: num(note?.lat, 22.3193),
  lng: num(note?.lng, 114.1694),
  color: typeof note?.color === "string" ? note.color : "#12140C",
  fontSize: num(note?.fontSize, 14),
  rotation: num(note?.rotation, 0),
  autoScale: note?.autoScale !== false,
  visible: note?.visible !== false,
});

const cleanView = (view) => {
  if (!view) return undefined;
  const center = isPoint(view.center) ? [Number(view.center[0]), Number(view.center[1])] : null;
  const zoom = num(view.zoom, null);
  if (!center || zoom === null) return undefined;
  return { center, zoom };
};

/**
 * Accepts a full snapshot, a bare document, or an older `{ doc: {...} }` dump.
 * @returns {{ doc: object, exportedAt: string|null }}
 */
export function parseSnapshot(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error("invalid-json");
  }
  const source = parsed?.doc && typeof parsed.doc === "object" ? parsed.doc : parsed;
  if (!source || typeof source !== "object") throw new Error("invalid-snapshot");
  if (!Array.isArray(source.routes) && !Array.isArray(source.shapes) && !Array.isArray(source.annotations)) {
    throw new Error("invalid-snapshot");
  }

  const name = typeof source.name === "string" && source.name.trim() ? source.name.trim() : null;
  const view = cleanView(source.view);
  const doc = {
    ...emptyDoc(name || "Imported map"),
    routes: (source.routes ?? []).map(cleanRoute).filter((route) => route.points.length > 1),
    shapes: (source.shapes ?? []).map(cleanShape).filter((shape) => shape.points.length > 0),
    annotations: (source.annotations ?? []).map(cleanAnnotation),
    ...(view ? { view } : {}),
  };
  return { doc, exportedAt: typeof parsed?.exportedAt === "string" ? parsed.exportedAt : null };
}

export const isSnapshotFile = (file) =>
  Boolean(file) && /\.(wayline\.)?json$/i.test(file.name || "");
