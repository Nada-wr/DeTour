import { jsPDF } from "jspdf";
import { BASEMAP_URL, fillTileUrl, labelUrl } from "./tiles";
import { dashArrayFor, routeLabelPoint, shapeAnchor, shapeBounds } from "./mapModel";
import { buildRouteOffsets } from "./routeOffset";

/**
 * "Download current map range" export.
 *
 * The visible viewport is redrawn into an offscreen canvas: the Lands Department
 * basemap + label tiles, the routes (with the same adaptive overlap offsets the
 * screen uses), the shapes and every label / annotation. Leaflet controls, the
 * drawing toolbar and temporary drafting layers are never painted, so the output
 * stays clean.
 */

const TILE_SIZE = 256;
const TILE_TIMEOUT = 9000;
const MAX_TILES = 320;
const FONT_STACK =
  '"Inter", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';

const loadImage = (url) =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = url;
    window.setTimeout(() => finish(null), TILE_TIMEOUT);
  });

const loadTile = async (variants) => {
  for (let i = 0; i < variants.length; i += 1) {
    const image = await loadImage(variants[i]);
    if (image && image.naturalWidth > 0) return image;
  }
  return null;
};

const tileVariants = (template, coords) => {
  const base = fillTileUrl(template, coords);
  return template.includes("{s}") ? [base.replace("{s}", "a"), base.replace("{s}", "b")] : [base];
};

function planTiles(map, width, height, scale) {
  const zoom = map.getZoom();
  let tileZoom = Math.max(0, Math.min(19, Math.round(zoom)));
  if (scale >= 2) tileZoom = Math.min(19, tileZoom + 1);
  const center = map.getCenter();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const ratio = Math.pow(2, zoom - tileZoom);
    const spanW = width / ratio;
    const spanH = height / ratio;
    const projected = map.project(center, tileZoom);
    const left = projected.x - spanW / 2;
    const top = projected.y - spanH / 2;
    const x0 = Math.floor(left / TILE_SIZE);
    const x1 = Math.floor((left + spanW) / TILE_SIZE);
    const y0 = Math.floor(top / TILE_SIZE);
    const y1 = Math.floor((top + spanH) / TILE_SIZE);
    const tiles = [];
    for (let x = x0; x <= x1; x += 1) {
      for (let y = y0; y <= y1; y += 1) {
        if (y < 0) continue;
        tiles.push({ x, y, z: tileZoom });
      }
    }
    if (tiles.length <= MAX_TILES || tileZoom === 0 || attempt === 2) {
      return { ratio, left, top, tiles };
    }
    tileZoom -= 1;
  }
  return { ratio: 1, left: 0, top: 0, tiles: [] };
}

function drawTiles(ctx, plan, loaded) {
  const size = TILE_SIZE * plan.ratio;
  loaded.forEach(({ image, x, y }) => {
    if (!image) return;
    const dx = (x * TILE_SIZE - plan.left) * plan.ratio;
    const dy = (y * TILE_SIZE - plan.top) * plan.ratio;
    ctx.drawImage(image, dx, dy, size + 0.6, size + 0.6);
  });
}

const tracePoints = (ctx, points, toPoint, close = false) => {
  if (!points || points.length < 2) return false;
  ctx.beginPath();
  points.forEach((point, index) => {
    const px = toPoint(point);
    if (index === 0) ctx.moveTo(px.x, px.y);
    else ctx.lineTo(px.x, px.y);
  });
  if (close) ctx.closePath();
  return true;
};

const applyDash = (ctx, dash) => {
  const pattern = dashArrayFor(dash);
  ctx.setLineDash(pattern ? pattern.split(/[ ,]+/).map(Number).filter(Boolean) : []);
};

function drawShapes(ctx, doc, toPoint) {
  (doc.shapes ?? []).forEach((shape) => {
    if (shape.visible === false) return;
    const points = shape.points ?? [];
    if (!points.length) return;
    const color = shape.color || "#2F6B4F";
    const weight = shape.weight ?? 3;
    const opacity = shape.opacity ?? 0.95;
    const filled = shape.filled !== false;

    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = weight;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    applyDash(ctx, shape.dash);

    if (shape.kind === "circle" && points.length) {
      const center = toPoint(points[0]);
      const edge = toPoint(points[1] ?? points[0]);
      const radius = Math.max(Math.hypot(edge.x - center.x, edge.y - center.y), 2);
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
      if (filled) {
        ctx.globalAlpha = opacity * 0.18;
        ctx.fill();
        ctx.globalAlpha = opacity;
      }
      ctx.stroke();
    } else if (shape.kind === "rect" && points.length > 1) {
      const [[lat1, lng1], [lat2, lng2]] = shapeBounds(shape);
      const a = toPoint([lat1, lng1]);
      const b = toPoint([lat2, lng2]);
      ctx.beginPath();
      ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
      if (filled) {
        ctx.globalAlpha = opacity * 0.18;
        ctx.fill();
        ctx.globalAlpha = opacity;
      }
      ctx.stroke();
    } else if (shape.kind === "point") {
      const at = toPoint(points[0]);
      ctx.beginPath();
      ctx.arc(at.x, at.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.lineWidth = Math.max(2, weight);
      ctx.strokeStyle = color;
      ctx.stroke();
    } else if (shape.kind === "arrow" && points.length > 1) {
      if (tracePoints(ctx, points, toPoint)) ctx.stroke();
      const tip = toPoint(points[points.length - 1]);
      const prev = toPoint(points[points.length - 2]);
      const angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
      const head = Math.max(10, weight * 3.4);
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(
        tip.x - head * Math.cos(angle - Math.PI / 7),
        tip.y - head * Math.sin(angle - Math.PI / 7),
      );
      ctx.lineTo(
        tip.x - head * Math.cos(angle + Math.PI / 7),
        tip.y - head * Math.sin(angle + Math.PI / 7),
      );
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    } else if (tracePoints(ctx, points, toPoint)) {
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawRoutes(ctx, doc, toPoint, offsets) {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  doc.routes.forEach((route) => {
    if (route.visible === false) return;
    const points = offsets.get(route.id) ?? route.points;
    if (!points || points.length < 2) return;
    ctx.save();
    ctx.globalAlpha = route.opacity ?? 0.95;
    ctx.strokeStyle = route.color || "#2F6B4F";
    ctx.lineWidth = Math.max(1, route.weight ?? 4);
    applyDash(ctx, route.dash);
    if (tracePoints(ctx, points, toPoint)) ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
}

const truncate = (ctx, text, maxWidth) => {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
};

function drawLabels(ctx, doc, toPoint, lang) {
  ctx.save();
  ctx.textBaseline = "middle";

  // route chips (mirrors the on-screen .wl-label pill)
  doc.routes.forEach((route) => {
    if (route.visible === false || route.showLabel === false) return;
    if (!route.points || route.points.length < 2) return;
    const anchor = toPoint(routeLabelPoint(route));
    const name = String(route.name ?? "").trim();
    if (!name) return;
    ctx.font = `600 12px ${FONT_STACK}`;
    const label = truncate(ctx, name, 190);
    const textWidth = ctx.measureText(label).width;
    const chipW = textWidth + 34;
    const chipH = 23;
    const x = anchor.x - chipW / 2;
    const y = anchor.y - chipH * 1.75;
    ctx.beginPath();
    const r = chipH / 2;
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + chipW, y, x + chipW, y + chipH, r);
    ctx.arcTo(x + chipW, y + chipH, x, y + chipH, r);
    ctx.arcTo(x, y + chipH, x, y, r);
    ctx.arcTo(x, y, x + chipW, y, r);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,255,255,0.97)";
    ctx.shadowColor = "rgba(18,20,15,0.22)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = "rgba(20,24,15,0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 13, y + chipH / 2, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = route.color || "#2F6B4F";
    ctx.fill();
    ctx.fillStyle = "#14180F";
    ctx.font = `600 12px ${FONT_STACK}`;
    ctx.fillText(label, x + 22, y + chipH / 2 + 0.5);
  });

  // shape captions
  (doc.shapes ?? []).forEach((shape) => {
    if (shape.visible === false) return;
    const text = String(shape.label?.text ?? "").trim();
    if (!text || shape.label?.show === false) return;
    const anchor = toPoint(shapeAnchor(shape));
    const size = shape.label?.size ?? 13;
    ctx.font = `600 ${size}px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(255,255,255,0.92)";
    ctx.strokeText(text, anchor.x, anchor.y);
    ctx.fillStyle = shape.label?.color || "#12140F";
    ctx.fillText(text, anchor.x, anchor.y);
    ctx.textAlign = "left";
  });

  // free text annotations
  const scaleFor = (zoom) => Math.min(3.6, Math.max(0.7, Math.pow(2, (zoom - 13) * 0.45)));
  const zoom = doc.view?.zoom ?? 12;
  doc.annotations.forEach((note) => {
    if (note.visible === false) return;
    const text = String(note.text ?? "").trim();
    if (!text) return;
    const size = note.autoScale ? Math.round((note.fontSize || 14) * scaleFor(zoom)) : note.fontSize || 14;
    const at = toPoint([note.lat, note.lng]);
    ctx.save();
    ctx.translate(at.x, at.y);
    if (note.rotation) ctx.rotate((note.rotation * Math.PI) / 180);
    ctx.font = `600 ${size}px ${FONT_STACK}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = note.color || "#12140C";
    ctx.fillText(text, 0, 0);
    ctx.restore();
  });

  ctx.restore();
  void lang;
}

/**
 * Paints the current viewport into a canvas.
 * @returns {Promise<{canvas: HTMLCanvasElement, width: number, height: number}>}
 */
export async function renderViewportCanvas({ map, doc, lang = "tc", scale = 2, draftId = null }) {
  if (!map || !doc) throw new Error("map-not-ready");
  const size = map.getSize();
  const width = Math.max(1, Math.round(size.x));
  const height = Math.max(1, Math.round(size.y));

  const plan = planTiles(map, width, height, scale);
  const mapZoom = map.getZoom();
  const docForExport = {
    ...doc,
    view: { ...(doc.view ?? {}), zoom: mapZoom, center: [map.getCenter().lat, map.getCenter().lng] },
    routes: doc.routes.filter((route) => route.id !== draftId),
  };

  const [basemapTiles, labelTiles] = await Promise.all([
    Promise.all(
      plan.tiles.map(async (tile) => ({
        ...tile,
        image: await loadTile(tileVariants(BASEMAP_URL, tile)),
      })),
    ),
    Promise.all(
      plan.tiles.map(async (tile) => ({
        ...tile,
        image: await loadTile(tileVariants(labelUrl(lang), tile)),
      })),
    ),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = "#E7E1D4";
  ctx.fillRect(0, 0, width, height);
  drawTiles(ctx, plan, basemapTiles);
  drawTiles(ctx, plan, labelTiles);

  const toPoint = (latlng) => map.latLngToContainerPoint(latlng);
  const offsets = buildRouteOffsets(
    docForExport.routes.filter((route) => route.visible !== false),
    mapZoom,
  );
  drawShapes(ctx, docForExport, toPoint);
  drawRoutes(ctx, docForExport, toPoint, offsets);
  drawLabels(ctx, docForExport, toPoint, lang);

  return { canvas, width, height };
}

const safeName = (name) =>
  String(name || "détour")
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "-")
    .slice(0, 60) || "détour";

const saveBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
};

const withExportState = async (map, task) => {
  const container = map.getContainer();
  container.classList.add("wl-exporting");
  try {
    return await task();
  } finally {
    container.classList.remove("wl-exporting");
  }
};

export async function downloadMapPng({ map, doc, lang, draftId, scale = 2 }) {
  return withExportState(map, async () => {
    const { canvas } = await renderViewportCanvas({ map, doc, lang, scale, draftId });
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("png-failed");
    saveBlob(blob, `${safeName(doc.name)}-map.png`);
  });
}

export async function downloadMapPdf({ map, doc, lang, draftId }) {
  return withExportState(map, async () => {
    const { canvas, width, height } = await renderViewportCanvas({
      map,
      doc,
      lang,
      scale: 2,
      draftId,
    });
    const landscape = width >= height;
    const pdf = new jsPDF({
      orientation: landscape ? "landscape" : "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 12;
    const titleSpace = 10;
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2 - titleSpace;
    const ratio = Math.min(maxW / width, maxH / height);
    const drawW = width * ratio;
    const drawH = height * ratio;
    const offsetX = margin + (maxW - drawW) / 2;
    const offsetY = margin + titleSpace + (maxH - drawH) / 2;

    pdf.setFontSize(11);
    pdf.setTextColor(26, 31, 26);
    pdf.text(String(doc.name || "De tour"), margin, margin + 4);
    pdf.setFontSize(8);
    pdf.setTextColor(120, 126, 116);
    pdf.text(
      `De tour · ${Math.round(width)}×${Math.round(height)}px viewport`,
      pageW - margin,
      margin + 4,
      { align: "right" },
    );

    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", offsetX, offsetY, drawW, drawH);
    pdf.save(`${safeName(doc.name)}-map.pdf`);
  });
}
