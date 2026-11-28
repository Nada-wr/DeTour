import { tGlobal } from "@/lib/i18n";

const SERVICES = [
  "https://routing.openstreetmap.de/routed-car",
  "https://router.project-osrm.org",
];

/**
 * Plans a driving route through every supplied [lat, lng] stop (2 or more).
 * Returns the road-following geometry plus distance (m) and duration (s).
 */
export async function planPath(stops) {
  const list = (stops ?? []).filter(
    (point) => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]),
  );
  if (list.length < 2) throw new Error(tGlobal("找不到可行路線"));

  const coords = list.map(([lat, lng]) => `${lng},${lat}`).join(";");
  let lastError = null;

  for (const base of SERVICES) {
    try {
      const response = await fetch(
        `${base}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false&continue_straight=false`,
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const route = data?.routes?.[0];
      const coordinates = route?.geometry?.coordinates;
      if (!coordinates?.length) throw new Error(data?.message || tGlobal("找不到可行路線"));

      return {
        points: coordinates.map(([lng, lat]) => [lat, lng]),
        distance: route.distance,
        duration: route.duration,
      };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error(tGlobal("找不到可行路線"));
}

/** Plans a driving route between two [lat, lng] points. */
export const planRoute = (from, to) => planPath([from, to]);