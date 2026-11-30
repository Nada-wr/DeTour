import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AttributionControl, Marker, MapContainer, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  HK_CENTER,
  ROUTE_ORIGINAL,
  routeLabelPoint,
  routeTypeLabel,
  routeTypeOf,
  routeWaypoints,
} from "@/lib/mapModel";
import { worksIcon } from "@/lib/shapeIcons";
import { buildRouteOffsets } from "@/lib/routeOffset";
import { readWheelStep, subscribeWheelStep } from "@/lib/wheelZoom";
import { useLang } from "@/lib/i18n";
import {
  basemapById,
  basemapTileUrl,
  isBasemapUsable,
  isVectorBasemap,
  labelUrl,
  readBasemapId,
  writeBasemapId,
} from "@/lib/tiles";
import VectorBasemap from "./VectorBasemap";
import MapEvents from "./MapEvents";
import MapControls from "./MapControls";
import ViewSync from "./ViewSync";
import RouteLine from "./RouteLine";
import RouteLabel from "./RouteLabel";
import DraftLayer from "./DraftLayer";
import ShapeLayer from "./ShapeLayer";
import AnnotationPin from "./AnnotationPin";

// Hands the Leaflet instance to the workspace so the PNG / PDF exporters can
// reuse the live viewport (center, zoom, size) without a second map instance.
function MapBridge({ mapRef }) {
  const map = useMap();
  useEffect(() => {
    if (!mapRef) return undefined;
    mapRef.current = map;
    return () => {
      if (mapRef.current === map) mapRef.current = null;
    };
  }, [map, mapRef]);
  return null;
}

/**
 * Wheel zoom the way MapLibre does it: the wheel only nudges a *target* zoom by
 * a fraction of a level and the map eases towards it, so one notch is a smooth
 * ~0.25 level step instead of a hard jump of a whole level.
 *
 * The easing has to come from Leaflet's own zoom animation (animate: true)
 * rather than from re-setting the view on every animation frame: every setView
 * re-grids the tile layer, and each freshly created tile starts at opacity 0 and
 * fades in, so a frame-by-frame setView blanks the basemap a couple of dozen
 * times per notch — which is what made the zoom read as stutter. Leaflet's
 * animation scales the tiles that are already loaded (CSS transform, no reload)
 * and commits a single view when the gesture ends.
 *
 * How far one notch travels is user-selectable (see lib/wheelZoom): a mouse
 * reports ~100px per notch, so the distance in levels is delta / 100 px times
 * the sensitivity in levels per notch. The 0.25 default reproduces the original
 * fixed 400px-per-level feel.
 */
const WHEEL_PX_PER_NOTCH = 100;
const WHEEL_MAX_STEP = 1;
// Leaflet snaps instead of animating a jump larger than zoomAnimationThreshold,
// so pending scrolling never builds up more than this.
const WHEEL_MAX_PENDING = 2.5;
// One animation covers at most this many levels; a fast spin chains animations
// instead of whipping through everything in a single quarter second.
const WHEEL_MAX_ANIMATED_STEP = 1.5;
// Leaflet's zoom animation is 250ms; anything much longer means we missed its
// transitionend event.
const WHEEL_ANIMATION_TIMEOUT = 700;

function SmoothWheelZoom() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    // Leaflet's own handler jumps by whole levels — replaced entirely.
    map.scrollWheelZoom.disable();

    let target = map.getZoom();
    let committed = target;
    let anchor = null;
    let animating = false;
    let ownZoom = false;
    let watchdog = 0;
    // Levels travelled per notch. Read from the shared store and kept in sync
    // while the user drags the slider in the layer panel, so the very next
    // wheel tick already uses the new sensitivity — no reload, and no effect
    // teardown (which would throw away the pending target / running animation).
    let stepPerNotch = readWheelStep();
    const unsubscribe = subscribeWheelStep((next) => {
      stepPerNotch = next;
    });

    const animateToTarget = () => {
      const zoom = map.getZoom();
      committed = zoom;
      const delta = target - zoom;
      if (Math.abs(delta) < 0.002) return;
      const step = Math.max(
        -WHEEL_MAX_ANIMATED_STEP,
        Math.min(WHEEL_MAX_ANIMATED_STEP, delta),
      );
      animating = true;
      ownZoom = true;
      map.setZoomAround(anchor ?? map.getCenter(), zoom + step, { animate: true });
      // Leaflet ends the animation on transitionend; if that event is lost (the
      // tab was hidden mid-gesture) the wheel would ignore input forever.
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        animating = false;
        ownZoom = false;
      }, WHEEL_ANIMATION_TIMEOUT);
    };

    const onZoomEnd = () => {
      clearTimeout(watchdog);
      animating = false;
      if (!ownZoom) {
        // The zoom came from somewhere else (the +/− buttons, a double click, a
        // pinch, a restored view): adopt it instead of dragging the map back.
        target = map.getZoom();
        committed = target;
        return;
      }
      ownZoom = false;
      // The wheel may have queued more distance while this animation ran.
      if (Math.abs(target - map.getZoom()) >= 0.002) animateToTarget();
    };

    const onWheel = (event) => {
      // Trackpads report tiny deltas, mice report ~100 per notch; both are
      // normalised to CSS pixels before being turned into a zoom distance.
      event.preventDefault();
      const unit =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientHeight : 1;
      const delta = event.deltaY * unit;
      if (!delta) return;

      const point = map.mouseEventToLatLng(event);
      if (point) anchor = point;

      if (!animating && map.getZoom() !== committed) {
        committed = map.getZoom();
        target = committed;
      }
      if (Math.abs(target - committed) > WHEEL_MAX_PENDING) target = committed;

      // A single wheel tick never moves more than WHEEL_MAX_STEP levels, so even
      // a page-granularity delta cannot swallow a whole level at once.
      const step = Math.max(
        -WHEEL_MAX_STEP,
        Math.min(WHEEL_MAX_STEP, (delta / WHEEL_PX_PER_NOTCH) * stepPerNotch),
      );
      target = Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), target - step));

      if (!animating) animateToTarget();
    };

    map.on("zoomend", onZoomEnd);
    container.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      clearTimeout(watchdog);
      unsubscribe();
      container.removeEventListener("wheel", onWheel);
      map.off("zoomend", onZoomEnd);
    };
  }, [map]);

  return null;
}

/**
 * Leaflet's attribution control accumulates every string a layer ever handed to
 * it, so switching language at runtime used to leave the previous wording on
 * screen ("底圖 © … Map, Basemap © … Map"). The control is therefore cleared and
 * rebuilt with exactly one line of text whenever the language changes.
 */
function AttributionSync({ text }) {
  const map = useMap();
  useEffect(() => {
    const control = map.attributionControl;
    if (!control) return undefined;
    const clear = () => {
      const entries = control._attributions ?? {};
      Object.keys(entries).forEach((key) => {
        let guard = 0;
        while (entries[key] > 0 && guard < 50) {
          control.removeAttribution(key);
          guard += 1;
        }
      });
    };
    control.setPrefix(false);
    clear();
    control.addAttribution(text);
    return () => {
      clear();
    };
  }, [map, text]);
  return null;
}

export default function MapCanvas({
  mapRef,
  doc,
  mode,
  draftId,
  routing,
  shapeKind,
  shapePoints,
  pendingWorks,
  selectedId,
  onMapClick,
  onMapDoubleClick,
  onSelect,
  onMoveShape,
  onMoveWaypoint,
  onInsertWaypoint,
  onRemoveWaypoint,
  onMoveRouteLabel,
  onMoveAnnotation,
  onViewChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}) {
  const { lang, t } = useLang();
  const [zoom, setZoom] = useState(doc.view?.zoom ?? 12);
  // Base map lives in the UI layer only (never in the saved document), and the
  // choice survives reloads through localStorage.
  const [basemapId, setBasemapId] = useState(() => readBasemapId());
  useEffect(() => {
    writeBasemapId(basemapId);
  }, [basemapId]);
  const basemap = basemapById(basemapId);
  const showLabels = basemap.labelOverlay !== false;
  // Smooth (fractional) zoom fires zoomend on every animation frame. The view
  // is collapsed into one trailing update so the workspace tree is not
  // re-rendered dozens of times per second while the user scrolls.
  const viewTimer = useRef(0);
  const pendingView = useRef(null);
  const pushView = useCallback(
    (next) => {
      pendingView.current = next;
      if (viewTimer.current) return;
      viewTimer.current = window.setTimeout(() => {
        viewTimer.current = 0;
        const latest = pendingView.current;
        pendingView.current = null;
        if (latest) onViewChange?.(latest);
      }, 220);
    },
    [onViewChange],
  );
  useEffect(
    () => () => {
      if (viewTimer.current) window.clearTimeout(viewTimer.current);
    },
    [],
  );
  const draft = useMemo(() => doc.routes.find((route) => route.id === draftId), [doc.routes, draftId]);
  // Partially overlapping routes get a small parallel nudge so their strokes
  // never sit on top of each other; the offset is tapered back to zero at every
  // stop, so endpoints and corners stay exactly where the user put them.
  const offsets = useMemo(
    () => buildRouteOffsets(doc.routes.filter((route) => route.visible !== false), zoom),
    [doc.routes, zoom],
  );

  return (
    // zoomSnap={0} keeps Leaflet on fractional zoom levels so SmoothWheelZoom
    // can step by fractions of a level instead of snapping to whole ones, and
    // scrollWheelZoom stays off so Leaflet's own whole-level handler cannot
    // stack on top of it. Both wheelPxPerZoomLevel and wheelDebounceTime are
    // omitted because they only configure that disabled handler.
    <MapContainer
      center={doc.view?.center ?? HK_CENTER}
      zoom={doc.view?.zoom ?? 12}
      minZoom={10}
      maxZoom={20}
      zoomSnap={0}
      zoomDelta={1}
      scrollWheelZoom={false}
      zoomControl={false}
      maxBounds={[
        [22.02, 113.6],
        [22.7, 114.65],
      ]}
      maxBoundsViscosity={0.9}
      attributionControl={false}
      className="h-full w-full"
    >
      {isVectorBasemap(basemap) ? (
        <VectorBasemap
          key={`basemap-${basemap.id}`}
          styleUrl={basemap.styleUrl}
          minZoom={basemap.minZoom ?? 10}
          maxZoom={basemap.maxZoom ?? 20}
        />
      ) : (
        <TileLayer
          key={`basemap-${basemap.id}-${lang}`}
          url={basemapTileUrl(basemap.id)}
          minZoom={basemap.minZoom ?? 10}
          maxZoom={basemap.maxZoom ?? 20}
          zIndex={1}
          crossOrigin="anonymous"
        />
      )}
      {showLabels && (
        <TileLayer
          key={`label-${basemap.id}-${lang}`}
          url={labelUrl(lang)}
          minZoom={10}
          maxZoom={20}
          zIndex={2}
          opacity={1}
          crossOrigin="anonymous"
          className="wl-label-tiles"
        />
      )}
      <AttributionControl position="bottomright" prefix={false} />
      <AttributionSync text={t(basemap.attribution)} />
      <MapBridge mapRef={mapRef} />
      <SmoothWheelZoom />
      <MapEvents
        mode={mode}
        onMapClick={onMapClick}
        onMapDoubleClick={onMapDoubleClick}
        onZoom={(value) => setZoom(Math.round(value))}
        onViewChange={pushView}
      />
      <ViewSync docId={doc.id} view={doc.view} />
      <MapControls
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={onUndo}
        onRedo={onRedo}
        basemapId={basemap.id}
        onBasemapChange={(id) => {
          const next = basemapById(id);
          if (isBasemapUsable(next)) setBasemapId(next.id);
        }}
      />

      <ShapeLayer
        shapes={doc.shapes ?? []}
        draft={mode === "shape" ? { kind: shapeKind, points: shapePoints } : null}
        selectedId={selectedId}
        interactive={mode === "idle"}
        onSelect={onSelect}
        onMove={onMoveShape}
      />

      {/* Panel order == paint order: the entry at the top of the layer list is
          drawn last, so it sits on top of the map. */}
      {[...doc.routes]
        .reverse()
        .map((route) => {
          const index = doc.routes.indexOf(route);
          const type = routeTypeOf(route, index);
          return route.visible ? (
            <Fragment key={route.id}>
              {route.id !== draftId && (
                <RouteLine
                  route={route}
                  points={offsets.get(route.id) ?? route.points}
                  zoom={zoom}
                  selected={selectedId === route.id}
                  interactive={mode === "idle"}
                  onSelect={onSelect}
                  onMoveWaypoint={onMoveWaypoint}
                  onInsertWaypoint={onInsertWaypoint}
                  onRemoveWaypoint={onRemoveWaypoint}
                />
              )}
              {route.id !== draftId &&
                route.showLabel &&
                route.name &&
                routeWaypoints(route).length > 1 && (
                  <RouteLabel
                    route={route}
                    point={routeLabelPoint(route)}
                    onMove={onMoveRouteLabel}
                    onSelect={onSelect}
                    typeLabel={routeTypeLabel(type, lang)}
                    original={type === ROUTE_ORIGINAL}
                    interactive={mode === "idle"}
                  />
                )}
            </Fragment>
          ) : null;
        })}

      {draft && <DraftLayer route={draft} routing={routing} />}

      {/* Worksite tapped while a diversion is being planned: shown immediately,
          before the routing service answers. */}
      {pendingWorks && (
        <Marker position={pendingWorks} icon={worksIcon(false, true)} interactive={false} zIndexOffset={900} />
      )}

      {doc.annotations
        .filter((note) => note.visible !== false)
        .reverse()
        .map((note) => (
          <AnnotationPin
            key={note.id}
            note={note}
            zoom={zoom}
            selected={selectedId === note.id}
            onSelect={onSelect}
            onMove={onMoveAnnotation}
          />
        ))}
    </MapContainer>
  );
}
