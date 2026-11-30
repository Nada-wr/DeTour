import { CircleMarker, Polyline } from "react-leaflet";
import ShapeGlyph from "./ShapeGlyph";
import { MAP_ACCENT, MAP_ACCENT_CONTRAST } from "@/lib/theme";

function DraftShape({ draft }) {
  const points = draft.points || [];
  return (
    <>
      {points.length > 1 && (
        <Polyline
          positions={points}
          interactive={false}
          pathOptions={{ color: MAP_ACCENT, weight: 2, opacity: 0.75, dashArray: "6 8" }}
        />
      )}
      {points.map((point, index) => (
        <CircleMarker
          key={`${point[0]}-${point[1]}-${index}`}
          center={point}
          radius={5}
          interactive={false}
          pathOptions={{
            color: MAP_ACCENT_CONTRAST,
            weight: 2,
            fillColor: MAP_ACCENT,
            fillOpacity: 1,
          }}
        />
      ))}
    </>
  );
}

export default function ShapeLayer({ shapes, draft, selectedId, interactive, onSelect, onMove }) {
  return (
    <>
      {[...shapes].reverse().map((shape) =>
        shape.visible === false ? null : (
          <ShapeGlyph
            key={shape.id}
            shape={shape}
            selected={selectedId === shape.id}
            interactive={interactive}
            onSelect={onSelect}
            onMove={onMove}
          />
        ),
      )}
      {draft && <DraftShape draft={draft} />}
    </>
  );
}