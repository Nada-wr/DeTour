import { tGlobal } from "@/lib/i18n";

const SERVICES = [
  "https://routing.openstreetmap.de/routed-car",
  "https://router.project-osrm.org",
];

/**
 * The public OSRM instances throttle bursts (HTTP 429), so every request goes
 * through one queue with a minimum gap. Diversion search fires a handful of
 * candidates in a row — without this spacing they all come back refused.
 */
const MIN_REQUEST_GAP_MS = 180;
const RETRY_DELAY_MS = 650;
const RETRIES_PER_SERVICE = 2;

let queue = Promise.resolve();
let lastRequestAt = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function schedule(task) {
  const run = queue.then(async () => {
    const wait = lastRequestAt + MIN_REQUEST_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      return await task();
    } finally {
      lastRequestAt = Date.now();
    }
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

const requestOptions = "?overview=full&geometries=geojson&steps=false&continue_straight=false";

async function requestOnce(url, signal) {
  return schedule(async () => {
    const response = await fetch(url, signal ? { signal } : undefined);
    if (!response.ok) {
      const error = new Error(`HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return response.json();
  });
}

const isRetryable = (error) =>
  !error?.status || error.status === 429 || error.status === 503 || error.status === 502;

/**
 * Plans a driving route through every supplied [lat, lng] stop (2 or more).
 * Returns the road-following geometry plus distance (m) and duration (s).
 * Rate-limited answers are retried once per service before the next one is tried.
 */
export async function planPath(stops, { signal } = {}) {
  const list = (stops ?? []).filter(
    (point) => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]),
  );
  if (list.length < 2) throw new Error(tGlobal("找不到可行路線"));

  const coords = list.map(([lat, lng]) => `${lng},${lat}`).join(";");
  let lastError = null;

  for (const base of SERVICES) {
    for (let attempt = 0; attempt < RETRIES_PER_SERVICE; attempt += 1) {
      try {
        const data = await requestOnce(`${base}/route/v1/driving/${coords}${requestOptions}`, signal);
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
        // An abort (diversion timeout) must not be retried or walked to the next
        // service — the caller has already stopped waiting for this answer.
        if (signal?.aborted) throw error;
        if (!isRetryable(error) || attempt === RETRIES_PER_SERVICE - 1) break;
        await sleep(RETRY_DELAY_MS * (attempt + 1));
      }
    }
  }

  throw lastError ?? new Error(tGlobal("找不到可行路線"));
}

/** Plans a driving route between two [lat, lng] points. */
export const planRoute = (from, to) => planPath([from, to]);

/**
 * Burst variant used by the diversion search: it skips the shared queue so the
 * candidates of one search wave can be in flight together. Per-instance
 * throttling is absorbed by retrying with backoff and by walking both OSRM
 * instances. The diversion deadline's signal aborts an in-flight request
 * immediately instead of leaving it to finish after the search gave up.
 */
export async function planPathBurst(stops, { signal } = {}) {
  const list = (stops ?? []).filter(
    (point) => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]),
  );
  if (list.length < 2) throw new Error(tGlobal("找不到可行路線"));

  const coords = list.map(([lat, lng]) => `${lng},${lat}`).join(";");
  const order = [...SERVICES].sort(() => Math.random() - 0.5);
  let lastError = null;

  for (const base of order) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (signal?.aborted) throw lastError ?? new Error(tGlobal("找不到可行路線"));
      try {
        const response = await fetch(
          `${base}/route/v1/driving/${coords}${requestOptions}`,
          signal ? { signal } : undefined,
        );
        if (!response.ok) {
          const error = new Error(`HTTP ${response.status}`);
          error.status = response.status;
          throw error;
        }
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
        // The search deadline already stopped waiting for this answer.
        if (signal?.aborted) throw error;
        if (!isRetryable(error) || attempt === 2) break;
        await sleep(RETRY_DELAY_MS * (attempt + 1) + Math.random() * 200);
      }
    }
  }

  throw lastError ?? new Error(tGlobal("找不到可行路線"));
}
