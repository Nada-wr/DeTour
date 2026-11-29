import { divIcon } from "leaflet";
import { escapeHtml } from "./mapModel";

const MOVE_PATH =
  "M12 3v18M3 12h18M9 5.5 12 2.5l3 3M9 18.5 12 21.5l3-3M5.5 9 2.5 12l3 3M18.5 9l3 3-3 3";

export const handleIcon = (color, selected) =>
  divIcon({
    className: "wl-label wl-grip",
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:22px;height:22px;border-radius:999px;background:${
      selected ? color : "#FFFFFF"
    };border:2px solid ${selected ? "#FFFFFF" : color};box-shadow:0 2px 8px rgba(18,20,15,0.3);display:flex;align-items:center;justify-content:center;cursor:move"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${
      selected ? "#FFFFFF" : color
    }" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${MOVE_PATH}"/></svg></div>`,
  });

/** `scale` follows the shape's size slider, so the dot grows with the marker. */
export const pointIcon = (color, scale = 1) => {
  const size = Math.max(8, Math.round(18 * scale));
  const border = Math.max(2, Math.round(3 * Math.min(scale, 1.6)));
  return divIcon({
    className: "wl-label wl-grip",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:999px;background:${color};border:${border}px solid #FFFFFF;box-shadow:0 2px 7px rgba(18,20,15,0.35);cursor:move"></div>`,
  });
};

/**
 * The cross counterpart of {@link pointIcon}: one small × pinned to a single
 * spot, sized by the same slider. A white underlay keeps the strokes legible on
 * dark satellite tiles without adding a chip behind them.
 */
export const crossIcon = (color, scale = 1) => {
  const size = Math.max(10, Math.round(20 * scale));
  return divIcon({
    className: "wl-label wl-grip",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-linecap="round" style="display:block;cursor:move"><path d="M5 5 19 19M19 5 5 19" stroke="#FFFFFF" stroke-width="7"/><path d="M5 5 19 19M19 5 5 19" stroke="${color}" stroke-width="3.6"/></svg>`,
  });
};

export const arrowIcon = (color, degrees) =>
  divIcon({
    className: "wl-label",
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    // Plain narrow triangle, no outline: the white stroke read as a halo on the
    // map and the wide chevron looked heavier than the other shape markers.
    html: `<div style="width:20px;height:20px;transform:rotate(${degrees}deg)"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2.6 16.2 21.4 7.8 21.4 Z" fill="${color}"/></svg></div>`,
  });

/**
 * Direction marker painted along an "arrow line" route. `degrees` is the
 * bearing of travel (0° = north), so the chevron must point UP in its own
 * artwork — rotating it by the bearing then makes it follow the road. The
 * previous path pointed east, which left every arrow lying 90° across the line.
 */
export const routeArrowIcon = (color, degrees, size = 48) => {
  // Same narrow triangle as the shape arrow (identical path, no outline), drawn
  // a little smaller than the icon box so it reads as a direction tick on the
  // line instead of a long spike.
  const glyph = Math.round(size * 0.6);
  return divIcon({
    className: "wl-label",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;transform:rotate(${degrees}deg);display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="${glyph}" height="${glyph}"><path d="M12 2.6 16.2 21.4 7.8 21.4 Z" fill="${color}"/></svg></div>`,
  });
};

/**
 * Worksite marker drawn where a diversion was told to keep clear. `pending`
 * adds a halo while the bypass is still being planned.
 */
export const worksIcon = (selected = false, pending = false) =>
  divIcon({
    className: "wl-label",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div style="width:30px;height:30px;border-radius:999px;background:#D9541E;border:2.5px solid #FFFFFF;box-shadow:0 3px 10px rgba(18,20,15,0.42)${
      pending ? ",0 0 0 9px rgba(217,84,30,0.22)" : ""
    };display:flex;align-items:center;justify-content:center;${
      selected ? "outline:2px solid rgba(217,84,30,0.55);outline-offset:2px;" : ""
    }cursor:${pending ? "progress" : "pointer"}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5.5 21 10 8h4l4.5 13"/><path d="M9.4 15.5h5.2"/></svg></div>`,
  });

export const shapeLabelIcon = (label) =>
  divIcon({
    className: "wl-label wl-grip",
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div style="transform:translate(-50%,-190%);display:inline-block;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,0.94);box-shadow:0 2px 10px rgba(18,20,15,0.18);font-family:var(--font-body);font-size:${
      Number(label.size) || 13
    }px;font-weight:600;line-height:1.35;color:${label.color || "#12140F"};white-space:nowrap;cursor:grab">${escapeHtml(
      label.text,
    )}</div>`,
  });

export function bearing(from, to) {
  const rad = (value) => (value * Math.PI) / 180;
  const lat1 = rad(from[0]);
  const lat2 = rad(to[0]);
  const dLng = rad(to[1] - from[1]);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.atan2(y, x) * 180) / Math.PI;
}