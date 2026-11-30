/**
 * Leaflet's path options take plain colour strings (they land on SVG
 * attributes, where CSS custom properties do not resolve), so the map-drawing
 * accent has to be mirrored here. Keep it in sync with --brand-rgb in
 * src/index.css (47 107 79).
 */
export const MAP_ACCENT = "rgb(47 107 79)";
export const MAP_ACCENT_CONTRAST = "#FFFFFF";
