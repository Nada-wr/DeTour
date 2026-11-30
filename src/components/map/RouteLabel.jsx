import { memo, useMemo, useRef, useState } from "react";
import { Marker } from "react-leaflet";
import { divIcon } from "leaflet";
import { escapeHtml } from "@/lib/mapModel";
import useLongPressDrag, { useGripPointers } from "./useLongPressDrag";

function RouteLabel({ route, point, onMove, onSelect, typeLabel, interactive = true }) {
  const snapshot = useRef(point);
  const latest = useRef(null);
  const markerRef = useRef(null);
  const [pos, setPos] = useState(null);

  const { begin } = useLongPressDrag({
    enabled: Boolean(onMove) && interactive,
    onStart: () => {
      snapshot.current = point;
      latest.current = null;
    },
    onDelta: (dLat, dLng) => {
      const next = [snapshot.current[0] + dLat, snapshot.current[1] + dLng];
      latest.current = next;
      setPos(next);
    },
    onEnd: () => {
      if (latest.current) onMove(route.id, latest.current);
      latest.current = null;
      setPos(null);
    },
  });

  // Touch and pointer presses bypass Leaflet's layer events, so the grip node
  // itself carries the hold detection.
  useGripPointers([markerRef], begin);

  const icon = useMemo(
    () =>
      divIcon({
        className: "wl-label wl-grip",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<div class="wl-label-chip wl-grip" style="transform:translate(-50%,-175%);display:inline-flex;align-items:center;gap:6px;max-width:250px;padding:4px 10px 4px 8px;border-radius:999px;background:rgba(255,255,255,0.97);box-shadow:0 4px 14px rgba(18,20,15,0.2);font-family:var(--font-body);font-size:13px;font-weight:600;letter-spacing:0.01em;color:#14180F;white-space:nowrap;border:1px solid rgba(20,24,15,0.08);cursor:grab"><span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:${route.color};flex:none"></span><span style="overflow:hidden;text-overflow:ellipsis">${escapeHtml(route.name)}</span>${
          typeLabel
            ? `<span class="wl-route-type" style="display:inline-block;padding:1px 6px;border-radius:6px;font-size:11px;font-weight:700;letter-spacing:0.02em;line-height:1.5;background:${route.color};background-image:linear-gradient(rgba(0,0,0,0.16),rgba(0,0,0,0.16));color:#FFFFFF;text-shadow:0 1px 2px rgba(0,0,0,0.55);box-shadow:inset 0 0 0 1px rgba(0,0,0,0.18);flex:none">${escapeHtml(typeLabel)}</span>`
            : ""
        }</div>`,
      }),
    [route.color, route.name, typeLabel],
  );

  return (
    <Marker
      ref={markerRef}
      position={pos ?? point}
      icon={icon}
      interactive={interactive}
      keyboard={false}
      zIndexOffset={800}
      eventHandlers={
        interactive
          ? {
              click: (event) => {
                event.originalEvent?.stopPropagation?.();
                onSelect?.(route.id);
              },
              mousedown: begin,
            }
          : {}
      }
    />
  );
}

// A label only depends on its own route and anchor point, so it can skip the
// re-render storm a big document triggers on every view change.
export default memo(RouteLabel);

