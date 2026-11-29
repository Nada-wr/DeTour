import { useEffect } from "react";
import { useMap } from "react-leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { setWorkerUrl } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";

/**
 * MapLibre GL basemap rendered underneath the Leaflet layers.
 *
 * OpenFreeMap only ships vector styles (MapLibre style JSON), so a Leaflet
 * TileLayer cannot display them. This component mounts the official Leaflet GL
 * adapter inside Leaflet's `tilePane` (kept non-interactive, so panning,
 * drawing and the annotation layers all stay in Leaflet's hands) and hands the
 * GL instance to the exporter so PNG / PDF snapshots keep the basemap.
 */

let workerConfigured = false;

// MapLibre spawns its worker from a package-relative URL, which does not
// survive Vite bundling; point it at the bundled copy instead.
function configureWorker() {
  if (workerConfigured) return;
  workerConfigured = true;
  try {
    setWorkerUrl(maplibreWorkerUrl);
  } catch {
    /* fall back to MapLibre's own default worker resolution */
  }
}

export default function VectorBasemap({ styleUrl, minZoom = 10, maxZoom = 20 }) {
  const map = useMap();

  useEffect(() => {
    if (!styleUrl) return undefined;
    configureWorker();

    const layer = maplibreGL({
      style: styleUrl,
      interactive: false,
      attributionControl: false,
      // html2canvas reads the DOM, not WebGL, so the canvas has to keep its
      // drawing buffer around for the exporter to snapshot it.
      preserveDrawingBuffer: true,
      canvasContextAttributes: { preserveDrawingBuffer: true },
      minZoom: Math.max(0, minZoom - 2),
      maxZoom,
    });
    layer.addTo(map);
    return () => {
      try {
        map.removeLayer(layer);
      } catch {
        /* the Leaflet map is already being torn down */
      }
    };
  }, [map, styleUrl, minZoom, maxZoom]);

  return null;
}
