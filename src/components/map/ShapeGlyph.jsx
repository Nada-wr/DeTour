import { useRef } from "react";
import { Circle, Marker, Polyline, Rectangle } from "react-leaflet";
import { shapeAnchor, shapeBounds, shapeRadius, translateShape } from "@/lib/mapModel";
import { arrowIcon, bearing, pointIcon, shapeLabelIcon } from "@/lib/shapeIcons";
import useLongPressDrag from "./useLongPressDrag";

export default function ShapeGlyph({ shape, selected, interactive, onSelect, onMove }) {
  const snapshot = useRef(shape);
  const points = shape.points || [];
  const anchor = shapeAnchor(shape);
  const filled = shape.filled !== false;

  const { dragging, begin } = useLongPressDrag({
    enabled: interactive,
    onStart: () => {
      snapshot.current = shape;
    },
    onDelta: (dLat, dLng) => {
      onMove(shape.id, translateShape(snapshot.current, dLat, dLng));
    },
  });

  const pathStyle = {
    color: shape.color,
    weight: shape.weight,
    opacity: shape.opacity ?? 0.95,
    fillColor: shape.color,
    fillOpacity: filled ? 0.18 : 0,
    lineCap: "round",
    lineJoin: "round",
  };

  // Invisible but hittable surface: every shape is grabbed by pressing it.
  const hitStyle = {
    color: shape.color,
    weight: Math.max(24, (shape.weight ?? 3) + 18),
    opacity: 0,
    fillColor: shape.color,
    fillOpacity: 0,
    lineCap: "round",
    lineJoin: "round",
  };

  const select = (event) => {
    event.originalEvent?.stopPropagation?.();
    onSelect(shape.id);
  };

  const hitHandlers = {
    click: select,
    mousedown: begin,
    touchstart: begin,
  };

  return (
    <>
      {shape.kind === "circle" && points.length > 0 && (
        <Circle
          center={points[0]}
          radius={Math.max(shapeRadius(shape), 2)}
          interactive={false}
          pathOptions={pathStyle}
        />
      )}
      {shape.kind === "rect" && points.length > 1 && (
        <Rectangle bounds={shapeBounds(shape)} interactive={false} pathOptions={pathStyle} />
      )}
      {(shape.kind === "line" || shape.kind === "arrow" || shape.kind === "polyline") &&
        points.length > 1 && (
          <Polyline positions={points} interactive={false} pathOptions={pathStyle} />
        )}
      {shape.kind === "arrow" && points.length > 1 && (
        <Marker
          position={points[points.length - 1]}
          icon={arrowIcon(
            shape.color,
            bearing(points[points.length - 2], points[points.length - 1]),
          )}
          interactive={false}
          zIndexOffset={400}
        />
      )}

      {shape.kind === "point" && points.length > 0 && (
        <Marker
          position={points[0]}
          icon={pointIcon(shape.color)}
          draggable={false}
          interactive={interactive}
          zIndexOffset={dragging ? 900 : selected ? 600 : 300}
          eventHandlers={hitHandlers}
        />
      )}
      {shape.kind === "circle" && points.length > 0 && (
        <Circle
          center={points[0]}
          radius={Math.max(shapeRadius(shape), 2)}
          interactive={interactive}
          pathOptions={hitStyle}
          eventHandlers={hitHandlers}
        />
      )}
      {shape.kind === "rect" && points.length > 1 && (
        <Rectangle
          bounds={shapeBounds(shape)}
          interactive={interactive}
          pathOptions={hitStyle}
          eventHandlers={hitHandlers}
        />
      )}
      {(shape.kind === "line" || shape.kind === "arrow" || shape.kind === "polyline") &&
        points.length > 1 && (
          <Polyline
            positions={points}
            interactive={interactive}
            pathOptions={hitStyle}
            eventHandlers={hitHandlers}
          />
        )}

      {shape.label?.text && shape.label.show !== false && (
        <Marker
          position={anchor}
          icon={shapeLabelIcon(shape.label)}
          interactive={false}
          zIndexOffset={650}
        />
      )}
    </>
  );
}
