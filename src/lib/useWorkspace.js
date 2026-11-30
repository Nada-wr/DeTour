import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  emptyDoc,
  lineLengthKm,
  makeAnnotation,
  makeRoute,
  makeShape,
  normalizeRouteTypes,
  ROUTE_DETOUR,
  ROUTE_ORIGINAL,
  routeTypeOf,
  routeWaypoints,
  sampleDoc,
  shapeKind,
} from "./mapModel";
import { loadActiveId, loadDocs, loadSeeded, saveActiveId, saveDocs, saveSeeded } from "./storage";
import { downloadFile, docToGeoJSON, docToKML, parseGeoFile } from "./geoFiles";
import { docToSnapshot, parseSnapshot, snapshotFileName } from "./docSnapshot";
import { planPath } from "./routing";
import {
  detourFailureMessage,
  planDetour,
  snapToLine,
  snapToLineOnScreen,
  WORKS_SNAP_M,
  WORKS_TAP_PX,
} from "./detour";
import { tGlobal } from "@/lib/i18n";

const HISTORY_LIMIT = 60;
const REORDERABLE = ["route", "shape", "annotation"];
const SAMPLE_DOC_ID = "doc_sample_v3";
const LEGACY_SAMPLE_IDS = ["doc_sample"];
// Example sheets seeded by earlier builds. They are dropped on load so an
// installed copy picks up the bundled 昭信路 example, but only while they are
// still the untouched example — a renamed sheet is the user's own work.
const OUTDATED_SAMPLE_IDS = ["doc_sample_v2"];
const isOutdatedSample = (item) =>
  OUTDATED_SAMPLE_IDS.includes(item?.id) && item?.name === "彌敦道工程 · 改道方案";

/** A sheet with nothing drawn on it — used to decide whether the sample is needed. */
function isBlankDoc(item) {
  return !(item.routes?.length || item.annotations?.length || item.shapes?.length);
}

/** The document's single original route, if it has one yet. */
function originalRouteOf(target) {
  const routes = target?.routes ?? [];
  const index = routes.findIndex((route, i) => routeTypeOf(route, i) === ROUTE_ORIGINAL);
  return index < 0 ? null : routes[index];
}

export function useWorkspace() {
  const [docs, setDocs] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [mode, setMode] = useState("idle");
  const [draftId, setDraftId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [routing, setRouting] = useState(false);
  const [shapeKindId, setShapeKindId] = useState(null);
  const [shapePoints, setShapePoints] = useState([]);
  // A document may only hold one original route; adding another one asks the
  // user whether to pick the stops themselves or automate a diversion.
  const [newRoutePrompt, setNewRoutePrompt] = useState(false);
  // Worksite tapped on the original route, and the detour being re-planned (if any).
  const [pendingWorks, setPendingWorks] = useState(null);
  const [diversionTarget, setDiversionTarget] = useState(null);
  const [historyTick, setHistoryTick] = useState(0);
  const backupRef = useRef(null);
  const routeSeqRef = useRef(0);
  const historyRef = useRef({ past: [], future: [] });
  const docsRef = useRef(null);
  // Taps on the map are handled inside a short delay so a double tap can close
  // the route; those callbacks can outlive a render, so they always read the
  // freshest doc/draft from these refs instead of a stale closure.
  const docRef = useRef(null);
  const draftIdRef = useRef(null);

  useEffect(() => {
    const stored = (loadDocs() ?? [])
      .filter((item) => !LEGACY_SAMPLE_IDS.includes(item.id) && !isOutdatedSample(item))
      // Older documents predate route kinds: stamp them on load so the cards,
      // labels and the detour workflow all agree on what is original.
      .map((item) => ({ ...item, routes: normalizeRouteTypes(item.routes ?? []) }));
    const lastActive = loadActiveId();
    let initial = stored;
    let preferred = lastActive;
    // The original site opens on a worked example, so a first visit gets the
    // "示例：昭信路改道" sheet (routes + note + marker) instead of an empty one.
    // The stored flag means we only ever seed once: if the user deletes the
    // example it stays deleted. An install that only still holds the previous
    // example ends up with `initial` empty and lands on the new one below.
    if (!loadSeeded()) {
      if (!stored.some((item) => !isBlankDoc(item))) {
        initial = [sampleDoc(), ...stored.filter((item) => item.id !== SAMPLE_DOC_ID)];
        preferred = SAMPLE_DOC_ID;
      }
      saveSeeded();
    }
    const list = initial.length ? initial : [sampleDoc()];
    setDocs(list);
    setActiveId(list.some((d) => d.id === preferred) ? preferred : list[0].id);
  }, []);

  // Timestamp of the last successful write: DocPanel renders it as
  // "已儲存 · HH:mm" so the debounce landing is visible to the user.
  const [savedAt, setSavedAt] = useState(null);

  useEffect(() => {
    if (!docs) return undefined;
    const timer = setTimeout(() => {
      saveDocs(docs);
      setSavedAt(Date.now());
    }, 350);
    return () => clearTimeout(timer);
  }, [docs]);

  useEffect(() => {
    if (activeId) saveActiveId(activeId);
  }, [activeId]);

  const doc = useMemo(() => docs?.find((d) => d.id === activeId) ?? null, [docs, activeId]);

  docsRef.current = docs;
  docRef.current = doc;
  draftIdRef.current = draftId;

  /**
   * Single funnel for document mutations so every change can be undone.
   * `options.record === false` skips the history entry (used by undo/redo itself).
   */
  const commitDocs = useCallback((producer, options = {}) => {
    const prev = docsRef.current;
    const next = typeof producer === "function" ? producer(prev) : producer;
    if (!next || next === prev) return next;
    if (options.record !== false && prev) {
      const history = historyRef.current;
      history.past.push(prev);
      if (history.past.length > HISTORY_LIMIT) history.past.shift();
      history.future = [];
    }
    docsRef.current = next;
    setDocs(next);
    setHistoryTick((tick) => tick + 1);
    return next;
  }, []);

  const patchDoc = useCallback(
    (patch) => {
      commitDocs((prev) =>
        prev?.map((item) =>
          item.id === activeId
            ? {
                ...item,
                ...(typeof patch === "function" ? patch(item) : patch),
                updatedAt: Date.now(),
              }
            : item,
        ),
      );
    },
    [activeId, commitDocs],
  );

  const updateRoute = useCallback(
    (id, patch) => {
      patchDoc((d) => ({
        routes: d.routes.map((route) => (route.id === id ? { ...route, ...patch } : route)),
      }));
    },
    [patchDoc],
  );

  const updateAnnotation = useCallback(
    (id, patch) => {
      patchDoc((d) => ({
        annotations: d.annotations.map((note) =>
          note.id === id ? { ...note, ...patch } : note,
        ),
      }));
    },
    [patchDoc],
  );

  const deleteItem = useCallback(
    (id) => {
      patchDoc((d) => ({
        // Deleting the original promotes the next route so a sheet that still
        // has routes never ends up without one.
        routes: normalizeRouteTypes(d.routes.filter((route) => route.id !== id)),
        annotations: d.annotations.filter((note) => note.id !== id),
        shapes: (d.shapes ?? []).filter((shape) => shape.id !== id),
      }));
      setSelectedId((current) => (current === id ? null : current));
      if (draftId === id) {
        backupRef.current = null;
        setDraftId(null);
        setMode("idle");
      }
      if (diversionTarget === id) setDiversionTarget(null);
    },
    [patchDoc, draftId, diversionTarget],
  );

  /** Starts a blank route of the given kind and hands the map over to the user. */
  const createRoute = useCallback(
    (type) => {
      const routes = docRef.current?.routes ?? [];
      const route = makeRoute(routes.length, [], type);
      backupRef.current = null;
      setShapeKindId(null);
      setShapePoints([]);
      patchDoc((d) => ({ routes: [...d.routes, route] }));
      setDraftId(route.id);
      setSelectedId(route.id);
      setMode("draw");
      return route;
    },
    [patchDoc],
  );

  /**
   * "New route": the first route of an empty sheet becomes the 原定路線 straight
   * away; once an original exists the user chooses manual or automatic.
   */
  const addRoute = useCallback(() => {
    if (routing) return;
    const routes = docRef.current?.routes ?? [];
    if (!routes.length) {
      createRoute(ROUTE_ORIGINAL);
      return;
    }
    setNewRoutePrompt(true);
  }, [createRoute, routing]);

  const dismissNewRoute = useCallback(() => setNewRoutePrompt(false), []);

  const startManualRoute = useCallback(() => {
    setNewRoutePrompt(false);
    createRoute(ROUTE_DETOUR);
  }, [createRoute]);

  /** Automatic: the user taps a worksite on the original route, we route around it. */
  const startAutoRoute = useCallback(() => {
    setNewRoutePrompt(false);
    const original = originalRouteOf(docRef.current);
    if (!original) {
      toast.error(tGlobal("請先建立原定路線"));
      return;
    }
    backupRef.current = null;
    setShapeKindId(null);
    setShapePoints([]);
    setDraftId(null);
    setPendingWorks(null);
    setDiversionTarget(null);
    setSelectedId(original.id);
    setMode("diversion");
    toast.info(tGlobal("請在原定路線上點選工程位置"));
  }, []);

  /** Re-picks the worksite of an existing diversion, keeping the same route row. */
  const replanDetour = useCallback((id) => {
    const route = docRef.current?.routes.find((item) => item.id === id);
    if (!route) return;
    setNewRoutePrompt(false);
    setDraftId(null);
    setPendingWorks(null);
    setDiversionTarget(id);
    setSelectedId(id);
    setMode("diversion");
    toast.info(tGlobal("請在原定路線上點選工程位置"));
  }, []);

  /** Drops the worksite marker (the diversion geometry itself is kept). */
  const clearWorksPoint = useCallback(
    (id) => {
      updateRoute(id, { works: null });
      if (diversionTarget === id) setDiversionTarget(null);
    },
    [diversionTarget, updateRoute],
  );

  const cancelDiversion = useCallback(() => {
    setPendingWorks(null);
    setDiversionTarget(null);
    setMode("idle");
  }, []);

  /**
   * Automatic diversion: snap the tap onto the original route, ask the routing
   * service for a bypass around it and only then create / refresh the route.
   * A failure always surfaces a message — never a silent empty route.
   */
  const pickWorksPoint = useCallback(
    async (point, map) => {
      const current = docRef.current;
      const original = originalRouteOf(current);
      if (!original) {
        toast.error(tGlobal("請先建立原定路線"));
        setMode("idle");
        return;
      }
      const geometry = (original.points?.length > 1 ? original.points : routeWaypoints(original)).filter(
        (item) => Array.isArray(item) && Number.isFinite(item[0]) && Number.isFinite(item[1]),
      );
      // Hit testing happens in screen space (~15 px around the drawn line), so a
      // tap lands whether it is on the stroke, just beside it, or in a gap between
      // two vertices. The geographic snap is only a fallback without a map.
      let snapped = null;
      if (map?.latLngToContainerPoint) {
        snapped = snapToLineOnScreen(map, point, geometry, WORKS_TAP_PX);
        if (!snapped) {
          toast.error(tGlobal("請在原定路線上點選工程位置"));
          return;
        }
      } else {
        snapped = snapToLine(point, geometry);
        if (!snapped || snapped.offset > WORKS_SNAP_M) {
          toast.error(tGlobal("請在原定路線上點選工程位置"));
          return;
        }
      }

      setPendingWorks(snapped.point);
      setRouting(true);
      try {
        const result = await planDetour({
          stops: routeWaypoints(original),
          geometry,
          works: snapped.point,
        });
        const first = result.points[0];
        const last = result.points[result.points.length - 1];
        // Diagnostics of the accepted candidate (offset tier / mileage / clearances).
        const detour = {
          offsetMeters: result.offsetMeters,
          side: result.side,
          spanMeters: result.spanMeters,
          requests: result.requests,
          clearance: result.clearance,
          deviation: result.deviation,
          startGap: result.startGap,
          endGap: result.endGap,
        };
        const targetId = diversionTarget;
        if (targetId) {
          updateRoute(targetId, {
            points: result.points,
            waypoints: [first, last],
            distance: result.distance,
            duration: result.duration,
            works: result.works,
            detour,
          });
          setSelectedId(targetId);
        } else {
          const routes = docRef.current?.routes ?? [];
          const route = {
            ...makeRoute(routes.length, [], ROUTE_DETOUR),
            points: result.points,
            waypoints: [first, last],
            distance: result.distance,
            duration: result.duration,
            works: result.works,
            detour,
          };
          patchDoc((d) => ({ routes: [...d.routes, route] }));
          setSelectedId(route.id);
        }
        setPendingWorks(null);
        setDiversionTarget(null);
        setMode("idle");
        toast.success(tGlobal("已產生替代路線"));
      } catch (error) {
        setPendingWorks(null);
        // The tap was fine but no road detour exists: keep the worksite on a route
        // row so the marker stays on the map (and is saved), and tell the user to
        // draw the diversion by hand — it can still be re-picked or cleared.
        if (error?.code !== "TAP") {
          const site = error.works ?? snapped.point;
          const targetId = diversionTarget;
          if (targetId) {
            updateRoute(targetId, { works: site });
            setSelectedId(targetId);
          } else {
            const routes = docRef.current?.routes ?? [];
            const route = { ...makeRoute(routes.length, [], ROUTE_DETOUR), works: site };
            patchDoc((d) => ({ routes: [...d.routes, route] }));
            setSelectedId(route.id);
          }
          setDiversionTarget(null);
          setMode("idle");
        }
        toast.error(detourFailureMessage(error));
      } finally {
        setRouting(false);
      }
    },
    [diversionTarget, patchDoc, updateRoute],
  );

  /** Asks OSRM for the driving geometry through every stop, keeping the newest request. */
  const planStops = useCallback(
    async (id, stops) => {
      routeSeqRef.current += 1;
      const seq = routeSeqRef.current;
      setRouting(true);
      try {
        const result = await planPath(stops);
        if (routeSeqRef.current !== seq) return null;
        updateRoute(id, {
          points: result.points,
          distance: result.distance,
          duration: result.duration,
        });
        return result;
      } finally {
        if (routeSeqRef.current === seq) setRouting(false);
      }
    },
    [updateRoute],
  );

  /** One tap = one more stop. The route is only closed by a double tap. */
  const addWaypoint = useCallback(
    (point) => {
      const id = draftIdRef.current;
      const route = docRef.current?.routes.find((item) => item.id === id);
      if (!id || !route) return;

      const current = routeWaypoints(route);
      const last = current[current.length - 1];
      // Ignore taps that land on the stop we just added.
      if (last && Math.abs(last[0] - point[0]) < 0.00008 && Math.abs(last[1] - point[1]) < 0.00008) {
        return;
      }

      const waypoints = [...current, point];
      // Straight-line preview first so every tap responds instantly.
      updateRoute(id, { waypoints, points: waypoints, distance: null, duration: null });
      if (waypoints.length < 2) return;

      planStops(id, waypoints).catch(() => {
        toast.error(tGlobal("無法規劃行車路線，請再點選一次途經點"));
      });
    },
    [planStops, updateRoute],
  );

  /** Double tap = close the route at that spot (the tapped spot becomes the end point). */
  const finishRoute = useCallback(
    async (point) => {
      const id = draftIdRef.current;
      const route = docRef.current?.routes.find((item) => item.id === id);
      if (!id || !route) return;

      const waypoints = [...routeWaypoints(route)];
      if (
        Array.isArray(point) &&
        Number.isFinite(point[0]) &&
        Number.isFinite(point[1]) &&
        (!waypoints.length ||
          Math.abs(waypoints[waypoints.length - 1][0] - point[0]) > 0.0003 ||
          Math.abs(waypoints[waypoints.length - 1][1] - point[1]) > 0.0003)
      ) {
        waypoints.push(point);
      }

      if (waypoints.length < 2) {
        toast.error(tGlobal("請先在地圖點選至少兩個途經點"));
        return;
      }

      updateRoute(id, { waypoints });

      try {
        const result = await planStops(id, waypoints);
        if (!result) return;
        backupRef.current = null;
        setDraftId(null);
        setMode("idle");
        toast.success(tGlobal("路線已建立，可拖動途經點調整"));
      } catch (error) {
        toast.error(tGlobal("無法規劃行車路線，請調整途經點"));
      }
    },
    [planStops, updateRoute],
  );

  /** Recomputes the whole route whenever its stops change. */
  const editRouteStops = useCallback(
    async (id, waypoints) => {
      updateRoute(id, { waypoints });
      try {
        await planStops(id, waypoints);
      } catch (error) {
        toast.error(tGlobal("無法規劃行車路線，請調整途經點"));
      }
    },
    [planStops, updateRoute],
  );

  const moveWaypoint = useCallback(
    (id, index, point) => {
      const route = docRef.current?.routes.find((item) => item.id === id);
      if (!route) return;
      const waypoints = [...routeWaypoints(route)];
      if (index < 0 || index >= waypoints.length) return;
      waypoints[index] = point;
      editRouteStops(id, waypoints);
    },
    [editRouteStops],
  );

  const insertWaypoint = useCallback(
    (id, index, point) => {
      const route = docRef.current?.routes.find((item) => item.id === id);
      if (!route) return;
      const waypoints = [...routeWaypoints(route)];
      const at = Math.min(Math.max(index, 1), waypoints.length - 1);
      waypoints.splice(at, 0, point);
      editRouteStops(id, waypoints);
      toast.success(tGlobal("已新增途經點"));
    },
    [editRouteStops],
  );

  const removeWaypoint = useCallback(
    (id, index) => {
      const route = docRef.current?.routes.find((item) => item.id === id);
      if (!route) return;
      const waypoints = [...routeWaypoints(route)];
      if (waypoints.length <= 2) {
        toast.error(tGlobal("路線至少要保留起點與終點"));
        return;
      }
      if (index < 0 || index >= waypoints.length) return;
      waypoints.splice(index, 1);
      editRouteStops(id, waypoints);
      toast.success(tGlobal("已刪除途經點"));
    },
    [editRouteStops],
  );

  const moveRouteLabel = useCallback(
    (id, point) => {
      updateRoute(id, { labelPos: point });
    },
    [updateRoute],
  );

  // Drag-to-move for free text annotations, mirroring moveRouteLabel.
  const moveAnnotation = useCallback(
    (id, point) => {
      updateAnnotation(id, { lat: point[0], lng: point[1] });
    },
    [updateAnnotation],
  );

  const setAllLabels = useCallback(
    (show) => {
      patchDoc((d) => ({
        routes: d.routes.map((route) => ({ ...route, showLabel: show })),
        shapes: (d.shapes ?? []).map((shape) => ({
          ...shape,
          label: { ...(shape.label ?? {}), show },
        })),
      }));
    },
    [patchDoc],
  );

  const discardDraft = useCallback(() => {
    const backup = backupRef.current;
    backupRef.current = null;
    if (backup) {
      updateRoute(backup.id, {
        points: backup.points,
        distance: backup.distance,
        duration: backup.duration,
        waypoints: backup.waypoints,
        labelPos: backup.labelPos,
      });
    } else if (draftId) {
      routeSeqRef.current += 1;
      patchDoc((d) => ({ routes: d.routes.filter((route) => route.id !== draftId) }));
    }
  }, [draftId, patchDoc, updateRoute]);

  const cancelDraft = useCallback(() => {
    discardDraft();
    setDraftId(null);
    setSelectedId(null);
    setMode("idle");
  }, [discardDraft]);

  const addAnnotationAt = useCallback(
    (point) => {
      const note = makeAnnotation(point);
      patchDoc((d) => ({ annotations: [...d.annotations, note] }));
      setSelectedId(note.id);
      setMode("idle");
    },
    [patchDoc],
  );

  const startAnnotate = useCallback(() => {
    setDraftId(null);
    setShapeKindId(null);
    setShapePoints([]);
    setMode("annotate");
  }, []);

  const startShape = useCallback((kind) => {
    setDraftId(null);
    setSelectedId(null);
    setShapeKindId(kind);
    setShapePoints([]);
    setMode("shape");
  }, []);

  const commitShape = useCallback(
    (kind, points) => {
      const shape = makeShape(kind, points, doc?.shapes?.length ?? 0);
      patchDoc((d) => ({ shapes: [...(d.shapes ?? []), shape] }));
      setSelectedId(shape.id);
      setShapeKindId(null);
      setShapePoints([]);
      setMode("idle");
    },
    [doc, patchDoc],
  );

  const addShapePoint = useCallback(
    (point) => {
      if (!shapeKindId) return;
      const next = [...shapePoints, point];
      const picks = shapeKind(shapeKindId).picks;
      if (picks && next.length >= picks) {
        commitShape(shapeKindId, next);
        return;
      }
      setShapePoints(next);
    },
    [shapeKindId, shapePoints, commitShape],
  );

  const finishShape = useCallback(() => {
    if (shapeKindId === "polyline" && shapePoints.length >= 2) {
      commitShape("polyline", shapePoints);
    }
  }, [shapeKindId, shapePoints, commitShape]);

  const cancelShape = useCallback(() => {
    setShapeKindId(null);
    setShapePoints([]);
    setMode("idle");
  }, []);

  const updateShape = useCallback(
    (id, patch) => {
      patchDoc((d) => ({
        shapes: (d.shapes ?? []).map((shape) =>
          shape.id === id ? { ...shape, ...patch } : shape,
        ),
      }));
    },
    [patchDoc],
  );

  const stopTool = useCallback(() => {
    if (mode === "shape") cancelShape();
    else if (mode === "diversion") cancelDiversion();
    else if (draftId) cancelDraft();
    else setMode("idle");
  }, [mode, draftId, cancelDraft, cancelShape, cancelDiversion]);

  const replanRoute = useCallback(
    (id) => {
      if (routing) return;
      const route = doc?.routes.find((item) => item.id === id);
      if (!route) return;
      if (draftId && draftId !== id) discardDraft();
      backupRef.current = {
        id,
        points: route.points,
        distance: route.distance,
        duration: route.duration,
        waypoints: route.waypoints ?? [],
        labelPos: route.labelPos ?? null,
      };
      updateRoute(id, { points: [], waypoints: [], distance: null, duration: null });
      setDraftId(id);
      setSelectedId(id);
      setMode("draw");
    },
    [doc, draftId, discardDraft, routing, updateRoute],
  );

  const dropDraft = useCallback(() => {
    if (!draftId) return;
    discardDraft();
  }, [draftId, discardDraft]);

  const selectDoc = useCallback(
    (id) => {
      const target = (docs ?? []).find((item) => item.id === id);
      const changed = Boolean(target) && id !== activeId;
      dropDraft();
      setActiveId(id);
      setMode("idle");
      setDraftId(null);
      setSelectedId(null);
      if (changed) {
        toast.info(
          tGlobal("已切換至「{name}」", { name: target.name || tGlobal("未命名地圖") }),
          { duration: 1800 },
        );
      }
    },
    [docs, activeId, dropDraft],
  );

  const createDoc = useCallback(() => {
    dropDraft();
    const next = emptyDoc(tGlobal("改道方案 {n}", { n: (docs?.length ?? 0) + 1 }));
    commitDocs((prev) => [next, ...(prev ?? [])]);
    setActiveId(next.id);
    setMode("idle");
    setDraftId(null);
    setSelectedId(null);
    toast.success(tGlobal("已建立新地圖"), { duration: 1800 });
  }, [docs, dropDraft, commitDocs]);

  const renameDoc = useCallback((name) => patchDoc({ name }), [patchDoc]);

  const deleteDoc = useCallback(
    (id) => {
      const remaining = (docs ?? []).filter((item) => item.id !== id);
      const list = remaining.length ? remaining : [emptyDoc(tGlobal("改道方案 {n}", { n: 1 }))];
      commitDocs(list);
      if (id === activeId) setActiveId(list[0].id);
      setMode("idle");
      setDraftId(null);
      setSelectedId(null);
      toast.success(tGlobal("已刪除地圖"), { duration: 1800 });
    },
    [docs, activeId, commitDocs],
  );

  const importFile = useCallback(
    async (file) => {
      const text = await file.text();
      const parsed = parseGeoFile(text, file.name);
      const next = {
        ...emptyDoc(parsed.name),
        routes: normalizeRouteTypes(parsed.routes ?? []),
        annotations: parsed.annotations,
        shapes: parsed.shapes ?? [],
        view: parsed.view,
      };
      commitDocs((prev) => [next, ...(prev ?? [])]);
      setActiveId(next.id);
      setMode("idle");
      setDraftId(null);
      setSelectedId(null);
      return next;
    },
    [commitDocs],
  );

  const undo = useCallback(() => {
    const history = historyRef.current;
    if (!history.past.length) return;
    const prev = history.past.pop();
    history.future.push(docsRef.current);
    docsRef.current = prev;
    setDocs(prev);
    setHistoryTick((tick) => tick + 1);
    setMode("idle");
    setDraftId(null);
    setShapePoints([]);
  }, []);

  const redo = useCallback(() => {
    const history = historyRef.current;
    if (!history.future.length) return;
    const next = history.future.pop();
    history.past.push(docsRef.current);
    docsRef.current = next;
    setDocs(next);
    setHistoryTick((tick) => tick + 1);
    setMode("idle");
    setDraftId(null);
    setShapePoints([]);
  }, []);

  // Reading through historyTick keeps canUndo / canRedo in sync with the stacks.
  const canUndo = useMemo(() => historyTick >= 0 && historyRef.current.past.length > 0, [historyTick]);
  const canRedo = useMemo(() => historyTick >= 0 && historyRef.current.future.length > 0, [historyTick]);

  /** Moves one route / shape / annotation up or down; later entries paint on top. */
  const reorder = useCallback(
    (kind, id, direction) => {
      if (!REORDERABLE.includes(kind)) return;
      const key = kind === "route" ? "routes" : kind === "shape" ? "shapes" : "annotations";
      patchDoc((item) => {
        const list = [...(item[key] ?? [])];
        const index = list.findIndex((entry) => entry.id === id);
        if (index < 0) return item;
        const target = index + (direction === "up" ? -1 : 1);
        if (target < 0 || target >= list.length) return item;
        const [moved] = list.splice(index, 1);
        list.splice(target, 0, moved);
        return { [key]: list };
      });
    },
    [patchDoc],
  );

  const exportSnapshot = useCallback(() => {
    if (!doc) return;
    downloadFile(snapshotFileName(doc), docToSnapshot(doc), "application/json");
  }, [doc]);

  const importSnapshot = useCallback(
    async (file) => {
      const text = await file.text();
      const { doc: next } = parseSnapshot(text);
      const normalized = { ...next, routes: normalizeRouteTypes(next.routes ?? []) };
      commitDocs((prev) => [normalized, ...(prev ?? [])]);
      setActiveId(normalized.id);
      setMode("idle");
      setDraftId(null);
      setSelectedId(null);
      return normalized;
    },
    [commitDocs],
  );

  const exportDoc = useCallback(
    (format) => {
      if (!doc) return;
      const safe = (doc.name || "wayline").trim().replace(/[\\/:*?"<>|]/g, "-");
      if (format === "kml") {
        downloadFile(`${safe}.kml`, docToKML(doc), "application/vnd.google-earth.kml+xml");
      } else {
        downloadFile(`${safe}.geojson`, docToGeoJSON(doc), "application/geo+json");
      }
    },
    [doc],
  );

  const saveView = useCallback(
    (view) => {
      patchDoc({ view });
    },
    [patchDoc],
  );

  const totalKm = useMemo(
    () => (doc ? doc.routes.reduce((sum, route) => sum + lineLengthKm(route.points), 0) : 0),
    [doc],
  );

  return {
    ready: Boolean(docs && doc),
    savedAt,
    docs: docs ?? [],
    doc,
    activeId,
    mode,
    draftId,
    selectedId,
    routing,
    shapeKind: shapeKindId,
    shapePoints,
    newRoutePrompt,
    pendingWorks,
    diversionTarget,
    totalKm,
    canUndo,
    canRedo,
    setSelectedId,
    addRoute,
    dismissNewRoute,
    startManualRoute,
    startAutoRoute,
    pickWorksPoint,
    replanDetour,
    clearWorksPoint,
    cancelDiversion,
    addWaypoint,
    pickPoint: addWaypoint,
    finishRoute,
    moveWaypoint,
    insertWaypoint,
    removeWaypoint,
    moveRouteLabel,
    moveAnnotation,
    setAllLabels,
    replanRoute,
    cancelDraft,
    startShape,
    addShapePoint,
    finishShape,
    cancelShape,
    updateShape,
    startAnnotate,
    stopTool,
    addAnnotationAt,
    updateRoute,
    updateAnnotation,
    deleteItem,
    selectDoc,
    createDoc,
    renameDoc,
    deleteDoc,
    importFile,
    exportDoc,
    exportSnapshot,
    importSnapshot,
    undo,
    redo,
    reorder,
    saveView,
  };
}