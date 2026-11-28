import { divIcon } from "leaflet";
import { escapeHtml } from "./mapModel";

const MOVE_PATH =
  "M12 3v18M3 12h18M9 5.5 12 2.5l3 3M9 18.5 12 21.5l3-3M5.5 9 2.5 12l3 3M18.5 9l3 3-3 3";

export const handleIcon = (color, selected) =>
  divIcon({
    className: "wl-label",
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:22px;height:22px;border-radius:999px;background:${
      selected ? color : "#FFFFFF"
    };border:2px solid ${selected ? "#FFFFFF" : color};box-shadow:0 2px 8px rgba(18,20,15,0.3);display:flex;align-items:center;justify-content:center;cursor:move"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${
      selected ? "#FFFFFF" : color
    }" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${MOVE_PATH}"/></svg></div>`,
  });

export const pointIcon = (color) =>
  divIcon({
    className: "wl-label",
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div style="width:18px;height:18px;border-radius:999px;background:${color};border:3px solid #FFFFFF;box-shadow:0 2px 7px rgba(18,20,15,0.35);cursor:move"></div>`,
  });

export const arrowIcon = (color, degrees) =>
  divIcon({
    className: "wl-label",
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    html: `<div style="width:20px;height:20px;transform:rotate(${degrees}deg)"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2.5 21 20.5 12 16.2 3 20.5 Z" fill="${color}" stroke="#FFFFFF" stroke-width="1.3" stroke-linejoin="round"/></svg></div>`,
  });

/**
 * Direction marker painted along an "arrow line" route. `degrees` is the
 * bearing of travel, so the chevron always points the way the route runs.
 */
export const routeArrowIcon = (color, degrees, size = 16) =>
  divIcon({
    className: "wl-label",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;transform:rotate(${degrees}deg)"><svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M9 3.6 20 12 9 20.4 12.6 12 Z" fill="${color}" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/></svg></div>`,
  });

export const shapeLabelIcon = (label) =>
  divIcon({
    className: "wl-label",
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