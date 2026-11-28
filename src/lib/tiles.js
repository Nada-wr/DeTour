export const TILE_SIZE = 256;

export const BASEMAP_URL =
  "https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/basemap/WGS84/{z}/{x}/{y}.png";

// Lands Department GeoInfo Map label overlay (bilingual: tc / en)
export const labelUrl = (lang) =>
  `https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/label/hk/${
    lang === "en" ? "en" : "tc"
  }/WGS84/{z}/{x}/{y}.png`;

export const fillTileUrl = (template, { x, y, z }) =>
  template
    .replace("{x}", String(x))
    .replace("{y}", String(y))
    .replace("{z}", String(z));

export const tileUrlVariants = (template) =>
  [template.replace("{s}", "a"), template.replace("{s}", "b")].filter(Boolean);
