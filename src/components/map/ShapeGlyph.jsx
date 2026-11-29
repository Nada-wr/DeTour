import { useRef, useState } from "react";
import { Circle, Marker, Polyline, Rectangle } from "react-leaflet";
import {
  shapeBounds,
  shapeLabelPoint,
  shapeRadius,
  shapeScale,
  shapeScaledPoints,
  translateShape,
} from "@/lib/mapModel";
import { arrowIcon, bearing, crossIcon, pointIcon, shapeLabelIcon } from "@/lib/shapeIcons";
import useLongPressDrag from "./useLongPressDrag";

export default function ShapeGlyph({ shape, selected, interactive, onSelect, onMove }) {
  const snapshot = useRef(shape);
  // The size slider is applied here, at render time, so `shape.points` stays the
  // geometry the user drew and dragging never fights with resizing.
  const points = shapeScaledPoints(shape);
  const scale = shapeScale(shape);
  // The cross behaves like the dot: one point, one small icon. Only the glyph
  // differs, so both kinds share the same marker block below.
  const isPoint = shape.kind === "point" || shape.kind === "cross";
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

  // The caption is its own grip: dragging it only moves labelPos, so the
  // geometry stays exactly where the user drew it (same model as route labels).
  const labelSnapshot = useRef(shapeLabelPoint(shape));
  const labelLatest = useRef(null);
  const [labelPos, setLabelPos] = useState(null);

  const { dragging: labelDragging, begin: beginLabel } = useLongPressDrag({
    enabled: interactive && Boolean(shape.label?.text) && typeof onMove === "function",
    onStart: () => {
      labelSnapshot.current = shapeLabelPoint(shape);
      labelLatest.current = null;
    },
    onDelta: (dLat, dLng) => {
      const next = [labelSnapshot.current[0] + dLat, labelSnapshot.current[1] + dLng];
      labelLatest.current = next;
      setLabelPos(next);
    },
    onEnd: () => {
      if (labelLatest.current) onMove(shape.id, { ...shape, labelPos: labelLatest.current });
      labelLatest.current = null;
      setLabelPos(null);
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

      {isPoint && points.length > 0 && (
        <Marker
          position={points[0]}
          icon={
            shape.kind === "cross"
              ? crossIcon(shape.color, scale)
              : pointIcon(shape.color, scale)
          }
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
          position={labelPos ?? shapeLabelPoint(shape)}
          icon={shapeLabelIcon(shape.label)}
          interactive={interactive}
          keyboard={false}
          zIndexOffset={labelDragging ? 950 : 650}
          eventHandlers={{
            click: select,
            mousedown: beginLabel,
            touchstart: beginLabel,
          }}
        />
      )}
    </>
  );
}
