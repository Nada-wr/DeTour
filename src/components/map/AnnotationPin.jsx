import { useMemo, useRef, useState } from "react";
import { Marker } from "react-leaflet";
import { divIcon } from "leaflet";
import { escapeHtml } from "@/lib/mapModel";
import useLongPressDrag, { useGripPointers } from "./useLongPressDrag";

const scaleFor = (zoom) => Math.min(3.6, Math.max(0.7, Math.pow(2, (zoom - 13) * 0.45)));

export default function AnnotationPin({ note, zoom, selected, onSelect, onMove }) {
  const size = note.autoScale ? Math.round(note.fontSize * scaleFor(zoom)) : note.fontSize;

  // Same gesture as route labels: hold the text, then drag it to a new spot.
  const snapshot = useRef([note.lat, note.lng]);
  const latest = useRef(null);
  const markerRef = useRef(null);
  const [pos, setPos] = useState(null);

  const { dragging, begin } = useLongPressDrag({
    enabled: note.visible !== false && typeof onMove === "function",
    onStart: () => {
      snapshot.current = [note.lat, note.lng];
      latest.current = null;
    },
    onDelta: (dLat, dLng) => {
      const next = [snapshot.current[0] + dLat, snapshot.current[1] + dLng];
      latest.current = next;
      setPos(next);
    },
    onEnd: () => {
      if (latest.current) onMove(note.id, latest.current);
      latest.current = null;
      setPos(null);
    },
  });

  useGripPointers([markerRef], begin);

  const icon = useMemo(
    () =>
      divIcon({
        className: "wl-anno wl-grip",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<div class="wl-grip" style="transform:translate(-50%,-50%) rotate(${note.rotation || 0}deg);font-family:var(--font-body);font-size:${size}px;font-weight:600;letter-spacing:0.015em;line-height:1.2;color:${note.color};white-space:nowrap;cursor:grab;text-shadow:0 0 3px #fff,0 0 6px #fff,0 1px 2px rgba(255,255,255,0.9);${
          selected ? "outline:1.5px dashed rgba(226,96,58,0.85);outline-offset:5px;" : ""
        }">${escapeHtml(note.text)}</div>`,
      }),
    [note.text, note.color, note.rotation, size, selected],
  );

  return (
    <Marker
      ref={markerRef}
      position={pos ?? [note.lat, note.lng]}
      icon={icon}
      keyboard={false}
      zIndexOffset={dragging ? 950 : 0}
      eventHandlers={{
        click: (event) => {
          event.originalEvent?.stopPropagation?.();
          onSelect(note.id);
        },
        mousedown: begin,
      }}
    />
  );
}