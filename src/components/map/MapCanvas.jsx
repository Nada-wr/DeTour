import { Fragment, useEffect, useMemo, useState } from "react";
import { AttributionControl, MapContainer, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { HK_CENTER, routeLabelPoint, routeWaypoints } from "@/lib/mapModel";
import { buildRouteOffsets } from "@/lib/routeOffset";
import { useLang } from "@/lib/i18n";
import {
  basemapById,
  basemapTileUrl,
  isBasemapUsable,
  labelUrl,
  readBasemapId,
  writeBasemapId,
} from "@/lib/tiles";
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
  const draft = useMemo(() => doc.routes.find((route) => route.id === draftId), [doc.routes, draftId]);
  // Partially overlapping routes get a small parallel nudge so their strokes
  // never sit on top of each other; the offset is tapered back to zero at every
  // stop, so endpoints and corners stay exactly where the user put them.
  const offsets = useMemo(
    () => buildRouteOffsets(doc.routes.filter((route) => route.visible !== false), zoom),
    [doc.routes, zoom],
  );

  return (
    <MapContainer
      center={doc.view?.center ?? HK_CENTER}
      zoom={doc.view?.zoom ?? 12}
      minZoom={10}
      maxZoom={20}
      zoomControl={false}
      maxBounds={[
        [22.02, 113.6],
        [22.7, 114.65],
      ]}
      maxBoundsViscosity={0.9}
      attributionControl={false}
      className="h-full w-full"
    >
      <TileLayer
        key={`basemap-${basemap.id}-${lang}`}
        url={basemapTileUrl(basemap.id)}
        minZoom={basemap.minZoom ?? 10}
        maxZoom={basemap.maxZoom ?? 20}
        zIndex={1}
        crossOrigin="anonymous"
      />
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
      <MapEvents
        mode={mode}
        onMapClick={onMapClick}
        onMapDoubleClick={onMapDoubleClick}
        onZoom={setZoom}
        onViewChange={onViewChange}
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
        .map((route) =>
          route.visible ? (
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
                  />
                )}
            </Fragment>
          ) : null,
        )}

      {draft && <DraftLayer route={draft} routing={routing} />}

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
