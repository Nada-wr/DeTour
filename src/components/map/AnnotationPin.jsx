import { useMemo } from "react";
import { Marker } from "react-leaflet";
import { divIcon } from "leaflet";
import { escapeHtml } from "@/lib/mapModel";

const scaleFor = (zoom) => Math.min(3.6, Math.max(0.7, Math.pow(2, (zoom - 13) * 0.45)));

export default function AnnotationPin({ note, zoom, selected, onSelect }) {
  const size = note.autoScale ? Math.round(note.fontSize * scaleFor(zoom)) : note.fontSize;

  const icon = useMemo(
    () =>
      divIcon({
        className: "wl-anno",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<div style="transform:translate(-50%,-50%) rotate(${note.rotation || 0}deg);font-family:var(--font-body);font-size:${size}px;font-weight:600;letter-spacing:0.015em;line-height:1.2;color:${note.color};white-space:nowrap;text-shadow:0 0 3px #fff,0 0 6px #fff,0 1px 2px rgba(255,255,255,0.9);${
          selected ? "outline:1.5px dashed rgba(226,96,58,0.85);outline-offset:5px;" : ""
        }">${escapeHtml(note.text)}</div>`,
      }),
    [note.text, note.color, note.rotation, size, selected],
  );

  return (
    <Marker
      position={[note.lat, note.lng]}
      icon={icon}
      eventHandlers={{
        click: (event) => {
          event.originalEvent?.stopPropagation?.();
          onSelect(note.id);
        },
      }}
    />
  );
}