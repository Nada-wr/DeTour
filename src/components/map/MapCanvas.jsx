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
 * Wheel zoom the way MapLibre does it: the wheel only moves a *target* zoom,
 * and the map eases towards it frame by frame (fractional zoom, no snapping),
 * so one notch of the wheel is a small continuous step instead of a hard jump
 * of a whole zoom level.
 */
const WHEEL_PX_PER_ZOOM_LEVEL = 420;
const WHEEL_EASE = 0.22;

function SmoothWheelZoom() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    // Leaflet's own handler jumps by whole levels — replaced entirely.
    map.scrollWheelZoom.disable();

    let target = map.getZoom();
    let current = target;
    let frame = 0;
    let anchor = null;

    const tick = () => {
      const diff = target - current;
      if (Math.abs(diff) < 0.002) {
        current = target;
        map.setZoomAround(anchor ?? map.getCenter(), current, { animate: false });
        frame = 0;
        return;
      }
      current += diff * WHEEL_EASE;
      map.setZoomAround(anchor ?? map.getCenter(), current, { animate: false });
      frame = requestAnimationFrame(tick);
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
      const min = map.getMinZoom();
      const max = map.getMaxZoom();
      target = Math.min(max, Math.max(min, target - delta / WHEEL_PX_PER_ZOOM_LEVEL));
      if (!frame) frame = requestAnimationFrame(tick);
    };

    container.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      container.removeEventListener("wheel", onWheel);
      if (frame) cancelAnimationFrame(frame);
      if (!map.scrollWheelZoom.enabled()) map.scrollWheelZoom.enable();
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
    // can ease through 0.x steps instead of snapping to whole levels.
    <MapContainer
      center={doc.view?.center ?? HK_CENTER}
      zoom={doc.view?.zoom ?? 12}
      minZoom={10}
      maxZoom={20}
      zoomSnap={0}
      zoomDelta={1}
      wheelPxPerZoomLevel={WHEEL_PX_PER_ZOOM_LEVEL}
      wheelDebounceTime={16}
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
