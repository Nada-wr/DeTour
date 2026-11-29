import { memo, useMemo, useRef, useState } from "react";
import { Marker, Polyline } from "react-leaflet";
import { divIcon } from "leaflet";
import {
  arrowHeadsAlong,
  dashArrayFor,
  dashCapFor,
  dashHasArrows,
  routeLegMidpoints,
  routeWaypoints,
} from "@/lib/mapModel";
import { routeArrowIcon, worksIcon } from "@/lib/shapeIcons";

const waypointIcon = (color, kind) =>
  divIcon({
    className: "wl-wp",
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    html: `<div style="width:16px;height:16px;border-radius:999px;background:${
      kind === "end" ? "#FFFFFF" : color
    };border:2.5px solid ${kind === "mid" ? "#FFFFFF" : color};box-shadow:0 2px 6px rgba(18,20,15,0.35);${
      kind === "start" ? "outline:2px solid rgba(255,255,255,0.85);" : ""
    }"></div>`,
  });

const addIcon = (color) =>
  divIcon({
    className: "wl-wp-add",
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    html: `<div style="width:20px;height:20px;border-radius:999px;background:rgba(255,255,255,0.96);border:1px dashed ${color};color:${color};display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;line-height:1;box-shadow:0 2px 6px rgba(18,20,15,0.18)">+</div>`,
  });

// "Arrow line" chevrons: 3× the previous 16 px head. The icon is anchored by its
// centre on a point that sits exactly on the polyline, so the larger head stays
// nailed to the route at every zoom level.
const ARROW_SIZE = 48;

function RouteLine({
  route,
  points,
  zoom = 14,
  selected,
  interactive,
  onSelect,
  onMoveWaypoint,
  onInsertWaypoint,
  onRemoveWaypoint,
}) {
  const dragIndex = useRef(0);
  const [drag, setDrag] = useState(null);
  const waypoints = routeWaypoints(route);
  const editable = Boolean(interactive && selected && onMoveWaypoint) && waypoints.length >= 2;
  // `points` carries the overlap-shifted geometry; the stops below still use the
  // untouched waypoints so the draggable markers never drift.
  const geometry = points && points.length > 1 ? points : route.points;

  const icons = useMemo(
    () => ({
      start: waypointIcon(route.color, "start"),
      mid: waypointIcon(route.color, "mid"),
      end: waypointIcon(route.color, "end"),
      add: addIcon(route.color),
    }),
    [route.color],
  );

  const legs = useMemo(
    () => (editable && onInsertWaypoint ? routeLegMidpoints(route) : []),
    [editable, onInsertWaypoint, route],
  );

  const preview =
    drag && waypoints.length > 1
      ? waypoints.map((point, index) => (index === drag.index ? drag.at : point))
      : null;

  const options = {
    color: route.color,
    weight: route.weight,
    opacity: route.opacity,
    dashArray: dashArrayFor(route.dash),
    lineCap: dashCapFor(route.dash),
    lineJoin: "round",
  };

  // "Arrow line": direction chevrons spaced by screen distance, so they stay
  // readable at every zoom and match what the PNG / PDF exporters paint.
  const heads = useMemo(
    () => (dashHasArrows(route.dash) ? arrowHeadsAlong(geometry, { zoom }) : []),
    [route.dash, geometry, zoom],
  );

  return (
    <>
      {selected && (
        <Polyline
          positions={geometry}
          interactive={false}
          pathOptions={{
            color: "#FFFFFF",
            weight: route.weight + 9,
            opacity: 0.55,
            lineCap: "round",
            lineJoin: "round",
          }}
        />
      )}
      <Polyline
        positions={geometry}
        interactive={interactive}
        pathOptions={options}
        eventHandlers={{
          click: (event) => {
            event.originalEvent?.stopPropagation?.();
            onSelect(route.id);
          },
        }}
      />

      {/* The worksite a diversion was routed around stays on the map so it can
          be re-picked or removed later. */}
      {route.works && (
        <Marker
          position={route.works}
          icon={worksIcon(selected)}
          zIndexOffset={640}
          eventHandlers={{
            click: (event) => {
              event.originalEvent?.stopPropagation?.();
              onSelect?.(route.id);
            },
          }}
        />
      )}

      {heads.map((head, index) => (
        <Marker
          key={`arrow-${index}`}
          position={head.at}
          icon={routeArrowIcon(route.color, head.bearing, ARROW_SIZE)}
          interactive={false}
          zIndexOffset={320}
        />
      ))}

      {preview && (
        <Polyline
          positions={preview}
          interactive={false}
          pathOptions={{
            color: route.color,
            weight: Math.max(route.weight, 4),
            opacity: 0.55,
            dashArray: "6 8",
            lineCap: "round",
          }}
        />
      )}

      {legs.map((leg) => (
        <Marker
          key={`add-${leg.index}`}
          position={leg.at}
          icon={icons.add}
          zIndexOffset={620}
          eventHandlers={{
            click: (event) => {
              event.originalEvent?.stopPropagation?.();
              onInsertWaypoint(route.id, leg.index, leg.at);
            },
          }}
        />
      ))}

      {editable &&
        waypoints.map((point, index) => {
          const kind = index === 0 ? "start" : index === waypoints.length - 1 ? "end" : "mid";
          return (
            <Marker
              key={`wp-${index}`}
              position={drag?.index === index ? drag.at : point}
              icon={icons[kind]}
              draggable
              autoPan={false}
              zIndexOffset={700}
              eventHandlers={{
                click: (event) => {
                  event.originalEvent?.stopPropagation?.();
                  onSelect(route.id);
                },
                dragstart: (event) => {
                  dragIndex.current = index;
                  const at = event.target.getLatLng();
                  setDrag({ index, at: [at.lat, at.lng] });
                },
                drag: (event) => {
                  const at = event.target.getLatLng();
                  setDrag({ index: dragIndex.current, at: [at.lat, at.lng] });
                },
                dragend: (event) => {
                  const at = event.target.getLatLng();
                  setDrag(null);
                  onMoveWaypoint(route.id, dragIndex.current, [at.lat, at.lng]);
                },
                contextmenu: (event) => {
                  event.originalEvent?.preventDefault?.();
                  onRemoveWaypoint?.(route.id, index);
                },
              }}
            />
          );
        })}
    </>
  );
}

// Big documents re-render on every pan / zoom tick; memo keeps untouched routes
// from rebuilding their polylines and marker icons.
export default memo(RouteLine);
