export const TILE_SIZE = 256;

export const BASEMAP_URL =
  "https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/basemap/WGS84/{z}/{x}/{y}.png";

// Lands Department GeoInfo Map label overlay (bilingual: tc / en)
export const labelUrl = (lang) =>
  `https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/label/hk/${
    lang === "en" ? "en" : "tc"
  }/WGS84/{z}/{x}/{y}.png`;

/* ---------------------------------------------------------------
 * Base map layers the user can switch between.
 *   * "lands-vector" / "lands-imagery" — Lands Department GeoInfo
 *     Map XYZ services (WGS84). Both verified reachable with CORS *.
 *   * "osm" — OpenStreetMap standard tiles.
 *   * "ofm-positron" / "ofm-bright" — OpenFreeMap vector styles.
 *     OpenFreeMap only publishes MapLibre style JSON (no raster endpoints),
 *     so these two entries are rendered by the MapLibre GL layer instead of
 *     a Leaflet TileLayer. No API key, no request quota.
 * ------------------------------------------------------------- */

/** OpenFreeMap publishes plain style JSON; version-less URLs always serve latest. */
export const OPENFREEMAP_POSITRON = "https://tiles.openfreemap.org/styles/positron";
export const OPENFREEMAP_BRIGHT = "https://tiles.openfreemap.org/styles/bright";

export const BASEMAPS = [
  {
    id: "lands-vector",
    label: "地政署矢量地形圖",
    hint: "向量圖磚，道路與地名清晰",
    url: BASEMAP_URL,
    labelOverlay: true,
    attribution: "底圖 © 地政總署 GeoInfo Map",
    minZoom: 10,
    maxZoom: 20,
  },
  {
    id: "lands-imagery",
    label: "地政署影像地圖",
    hint: "航拍影像，適合標示實地位置",
    url: "https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/{z}/{x}/{y}.png",
    labelOverlay: true,
    attribution: "底圖 © 地政總署 GeoInfo Map",
    minZoom: 10,
    maxZoom: 20,
  },
  {
    id: "osm",
    label: "OpenStreetMap",
    hint: "開放街圖，覆蓋全球",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    labelOverlay: false,
    attribution: "© OpenStreetMap 貢獻者",
    minZoom: 10,
    maxZoom: 19,
  },
  {
    id: "ofm-positron",
    label: "OpenFreeMap Positron",
    hint: "淺色矢量底圖，線條柔和，適合疊加路線",
    type: "vector",
    styleUrl: OPENFREEMAP_POSITRON,
    labelOverlay: false,
    attribution: "© OpenFreeMap © OpenMapTiles · 資料 © OpenStreetMap 貢獻者",
    minZoom: 10,
    maxZoom: 20,
  },
  {
    id: "ofm-bright",
    label: "OpenFreeMap Bright",
    hint: "彩色矢量底圖，地物分明，適合匯報",
    type: "vector",
    styleUrl: OPENFREEMAP_BRIGHT,
    labelOverlay: false,
    attribution: "© OpenFreeMap © OpenMapTiles · 資料 © OpenStreetMap 貢獻者",
    minZoom: 10,
    maxZoom: 20,
  },
];

/** Vector (MapLibre style) layers need the GL renderer, not a TileLayer. */
export const isVectorBasemap = (layer) => Boolean(layer) && layer.type === "vector";

export const DEFAULT_BASEMAP_ID = "lands-vector";
const LS_BASEMAP_KEY = "detour:basemap";

export const basemapById = (id) =>
  BASEMAPS.find((layer) => layer.id === id) || BASEMAPS[0];

/** Is this layer usable right now? (`available: false` marks a layer as off.) */
export const isBasemapUsable = (layer) => Boolean(layer) && layer.available !== false;

export function readBasemapId() {
  if (typeof window === "undefined") return DEFAULT_BASEMAP_ID;
  try {
    const saved = window.localStorage.getItem(LS_BASEMAP_KEY);
    const layer = BASEMAPS.find((item) => item.id === saved);
    // A layer saved by an older build (e.g. the retired MapTiler entry) must
    // not break the map — unknown ids fall back to the default basemap.
    if (layer && isBasemapUsable(layer)) return layer.id;
  } catch {
    /* ignore private-mode failures */
  }
  return DEFAULT_BASEMAP_ID;
}

export function writeBasemapId(id) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LS_BASEMAP_KEY, id);
  } catch {
    /* ignore */
  }
}

/**
 * Tile template ready for Leaflet / the exporters. Vector styles have no XYZ
 * template of their own, so they fall back to the default raster service.
 */
export function basemapTileUrl(id) {
  const layer = basemapById(id);
  if (!layer || isVectorBasemap(layer) || !isBasemapUsable(layer)) {
    return basemapById(DEFAULT_BASEMAP_ID).url;
  }
  return layer.url;
}

export const fillTileUrl = (template, { x, y, z }) =>
  template
    .replace("{x}", String(x))
    .replace("{y}", String(y))
    .replace("{z}", String(z));

export const tileUrlVariants = (template) =>
  [template.replace("{s}", "a"), template.replace("{s}", "b")].filter(Boolean);
