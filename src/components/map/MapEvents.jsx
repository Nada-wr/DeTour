import { useEffect, useRef } from "react";
import { useMap, useMapEvents } from "react-leaflet";

const DBL_WAIT = 260;

export default function MapEvents({
  mode,
  onMapClick,
  onMapDoubleClick,
  onZoom,
  onViewChange,
}) {
  const map = useMap();
  const lastTapRef = useRef({ t: 0, point: null });

  useMapEvents({
    click(event) {
      const point = [event.latlng.lat, event.latlng.lng];
      const last = lastTapRef.current;
      const sameSpot =
        Boolean(last.point) &&
        Math.abs(point[0] - last.point[0]) < 0.00004 &&
        Math.abs(point[1] - last.point[1]) < 0.00004;
      const quick = Date.now() - last.t < DBL_WAIT;
      lastTapRef.current = { t: Date.now(), point };

      if (mode !== "draw") {
        onMapClick(point);
        return;
      }
      // Taps add a stop immediately, exactly like Google Maps. The second tap of
      // a double tap is swallowed here so closing a route never adds a duplicate.
      if (quick && sameSpot) return;
      onMapClick(point);
    },
    dblclick(event) {
      if (mode !== "draw") return;
      onMapDoubleClick?.([event.latlng.lat, event.latlng.lng]);
    },
    zoomend() {
      onZoom(map.getZoom());
      const center = map.getCenter();
      onViewChange?.({ center: [center.lat, center.lng], zoom: map.getZoom() });
    },
    moveend() {
      const center = map.getCenter();
      onViewChange?.({ center: [center.lat, center.lng], zoom: map.getZoom() });
    },
  });

  useEffect(() => {
    const container = map.getContainer();
    container.classList.toggle("wl-drawing", mode !== "idle");
    if (mode === "idle") map.doubleClickZoom.enable();
    else map.doubleClickZoom.disable();
  }, [mode, map]);

  return null;
}
