import { useMemo, useRef, useState } from "react";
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
import useLongPressDrag, { useGripPointers } from "./useLongPressDrag";

export default function ShapeGlyph({ shape, selected, interactive, onSelect, onMove }) {
  const snapshot = useRef(shape);
  const latest = useRef(null);
  // One ref per hittable layer: the grip listens on the DOM node Leaflet built
  // for each of them, because touch/pointer presses never reach eventHandlers.
  const pointRef = useRef(null);
  const hitCircleRef = useRef(null);
  const hitRectRef = useRef(null);
  const hitLineRef = useRef(null);
  const labelRef = useRef(null);
  // Dragging previews locally and writes the document once, on release. That
  // keeps a drag to a single undo step and - just as important - means the
  // marker/icon below is never re-created while a finger is holding it, which
  // is what used to cancel the touch on Android Chrome.
  const [preview, setPreview] = useState(null);
  const view = preview ?? shape;

  // The size slider is applied here, at render time, so `shape.points` stays the
  // geometry the user drew and dragging never fights with resizing.
  const points = shapeScaledPoints(view);
  const scale = shapeScale(view);
  // The cross behaves like the dot: one point, one small icon. Only the glyph
  // differs, so both kinds share the same marker block below.
  const isPoint = shape.kind === "point" || shape.kind === "cross";
  const filled = view.filled !== false;

  const { dragging, begin } = useLongPressDrag({
    enabled: interactive,
    onStart: () => {
      snapshot.current = shape;
      latest.current = null;
    },
    onDelta: (dLat, dLng) => {
      const next = translateShape(snapshot.current, dLat, dLng);
      latest.current = next;
      setPreview(next);
    },
    onEnd: () => {
      const next = latest.current;
      latest.current = null;
      setPreview(null);
      if (next) onMove(shape.id, next);
    },
  });

  // The caption is its own grip: dragging it only moves labelPos, so the
  // geometry stays exactly where the user drew it (same model as route labels).
  const labelSnapshot = useRef(shapeLabelPoint(view));
  const labelLatest = useRef(null);
  const [labelPos, setLabelPos] = useState(null);

  const { dragging: labelDragging, begin: beginLabel } = useLongPressDrag({
    enabled: interactive && Boolean(shape.label?.text) && typeof onMove === "function",
    onStart: () => {
      labelSnapshot.current = shapeLabelPoint(view);
      labelLatest.current = null;
    },
    onDelta: (dLat, dLng) => {
      const next = [labelSnapshot.current[0] + dLat, labelSnapshot.current[1] + dLng];
      labelLatest.current = next;
      setLabelPos(next);
    },
    onEnd: () => {
      if (labelLatest.current) onMove(shape.id, { ...view, labelPos: labelLatest.current });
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
    className: "wl-grip",
    color: shape.color,
    weight: Math.max(24, (shape.weight ?? 3) + 18),
    opacity: 0,
    fillColor: shape.color,
    fillOpacity: 0,
    lineCap: "round",
    lineJoin: "round",
  };

  // Icon objects are Leaflet identity-compared: a fresh object on every render
  // makes react-leaflet call setIcon(), which swaps the DOM node under the
  // finger and kills the gesture. Memoise them on the visual inputs only.
  const headBearing = useMemo(() => {
    if (points.length < 2) return 0;
    const value = bearing(points[points.length - 2], points[points.length - 1]);
    return Math.round(value * 10) / 10;
  }, [points]);

  const headIcon = useMemo(() => arrowIcon(shape.color, headBearing), [shape.color, headBearing]);

  const pointShapeIcon = useMemo(
    () => (shape.kind === "cross" ? crossIcon(shape.color, scale) : pointIcon(shape.color, scale)),
    [shape.kind, shape.color, scale],
  );

  const labelIcon = useMemo(() => shapeLabelIcon(view.label), [view.label]);

  const select = (event) => {
    event.originalEvent?.stopPropagation?.();
    onSelect(shape.id);
  };

  // A finger never reaches eventHandlers (see useGripPointers), so the press is
  // taken off the layer's own node; `mousedown` stays as the desktop fallback.
  useGripPointers([pointRef, hitCircleRef, hitRectRef, hitLineRef], begin);
  useGripPointers([labelRef], beginLabel);

  const hitHandlers = {
    click: select,
    mousedown: begin,
  };

  return (
    <>
      {shape.kind === "circle" && points.length > 0 && (
        <Circle
          center={points[0]}
          radius={Math.max(shapeRadius(view), 2)}
          interactive={false}
          pathOptions={pathStyle}
        />
      )}
      {shape.kind === "rect" && points.length > 1 && (
        <Rectangle bounds={shapeBounds(view)} interactive={false} pathOptions={pathStyle} />
      )}
      {(shape.kind === "line" || shape.kind === "arrow" || shape.kind === "polyline") &&
        points.length > 1 && (
          <Polyline positions={points} interactive={false} pathOptions={pathStyle} />
        )}
      {shape.kind === "arrow" && points.length > 1 && (
        <Marker
          position={points[points.length - 1]}
          icon={headIcon}
          interactive={false}
          zIndexOffset={400}
        />
      )}

      {isPoint && points.length > 0 && (
        <Marker
          ref={pointRef}
          position={points[0]}
          icon={pointShapeIcon}
          draggable={false}
          interactive={interactive}
          zIndexOffset={dragging ? 900 : selected ? 600 : 300}
          eventHandlers={hitHandlers}
        />
      )}
      {shape.kind === "circle" && points.length > 0 && (
        <Circle
          ref={hitCircleRef}
          center={points[0]}
          radius={Math.max(shapeRadius(view), 2)}
          interactive={interactive}
          pathOptions={hitStyle}
          eventHandlers={hitHandlers}
        />
      )}
      {shape.kind === "rect" && points.length > 1 && (
        <Rectangle
          ref={hitRectRef}
          bounds={shapeBounds(view)}
          interactive={interactive}
          pathOptions={hitStyle}
          eventHandlers={hitHandlers}
        />
      )}
      {(shape.kind === "line" || shape.kind === "arrow" || shape.kind === "polyline") &&
        points.length > 1 && (
          <Polyline
            ref={hitLineRef}
            positions={points}
            interactive={interactive}
            pathOptions={hitStyle}
            eventHandlers={hitHandlers}
          />
        )}

      {shape.label?.text && shape.label.show !== false && (
        <Marker
          ref={labelRef}
          position={labelPos ?? shapeLabelPoint(view)}
          icon={labelIcon}
          interactive={interactive}
          keyboard={false}
          zIndexOffset={labelDragging ? 950 : 650}
          eventHandlers={{ click: select, mousedown: beginLabel }}
        />
      )}
    </>
  );
}
