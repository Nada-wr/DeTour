import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

/**
 * Screenshot-style map export.
 *
 * The PNG / PDF download is a straight screen grab of the live Leaflet
 * viewport (`.leaflet-container`), so the file always matches what the user
 * sees: basemap, labels, routes, shapes, annotations and the attribution strip.
 * No tile stitching is involved any more.
 *
 * While the grab is in flight the page carries `body.exporting`; the stylesheet
 * hides every piece of map / app chrome from that state, but keeps the
 * attribution control (licensing requirement) untouched.
 */

const EXPORT_CLASS = "exporting";

const nextFrame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

/** Adds the export state and flushes style/layout so the grab sees it. */
const enterExportState = () => {
  document.body.classList.add(EXPORT_CLASS);
  // Force a synchronous style + layout pass: the first captured frame already
  // has the chrome hidden, which keeps hide / capture / restore inside one
  // frame budget and avoids a flash of the toolbar in the output.
  void document.body.offsetHeight;
};

const restoreExportState = () => {
  document.body.classList.remove(EXPORT_CLASS);
};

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

/**
 * Grabs the live map viewport with html2canvas.
 * @returns {Promise<HTMLCanvasElement>} the capture, at `scale` × CSS pixels.
 */
export async function captureMapCanvas({ map, scale = 2 } = {}) {
  const container = map?.getContainer?.();
  if (!container) throw new Error("map-unavailable");

  const width = Math.round(container.clientWidth);
  const height = Math.round(container.clientHeight);
  if (!width || !height) throw new Error("map-not-ready");

  enterExportState();
  try {
    await nextFrame();
    const canvas = await html2canvas(container, {
      scale,
      width,
      height,
      scrollX: 0,
      scrollY: 0,
      windowWidth: document.documentElement.clientWidth,
      windowHeight: document.documentElement.clientHeight,
      backgroundColor: "#ffffff",
      useCORS: true,
      allowTaint: false,
      logging: false,
      imageTimeout: 20000,
      removeContainer: true,
    });
    if (!canvas || !canvas.width || !canvas.height) throw new Error("capture-failed");
    return canvas;
  } finally {
    // Always — success, failure or throw — put the UI back exactly as it was.
    restoreExportState();
  }
}

const canvasToBlob = (canvas, type) =>
  new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type);
  });

export async function downloadMapPng({ map, doc, scale = 2 }) {
  const canvas = await captureMapCanvas({ map, scale });
  let blob = null;
  try {
    blob = await canvasToBlob(canvas, "image/png");
  } catch (error) {
    throw new Error("png-tainted");
  }
  if (!blob) throw new Error("png-failed");
  saveBlob(blob, `${safeName(doc?.name)}-map.png`);
  return { width: canvas.width, height: canvas.height, scale };
}

export async function downloadMapPdf({ map, doc, scale = 2 }) {
  const canvas = await captureMapCanvas({ map, scale });
  const width = canvas.width;
  const height = canvas.height;

  let dataUrl = "";
  try {
    dataUrl = canvas.toDataURL("image/png");
  } catch (error) {
    throw new Error("pdf-tainted");
  }
  if (!dataUrl) throw new Error("pdf-failed");

  // One page, exactly the aspect ratio of the grab, image edge to edge:
  // what is on screen is what lands in the PDF.
  const pdf = new jsPDF({
    orientation: width >= height ? "landscape" : "portrait",
    unit: "px",
    format: [width, height],
    compress: true,
  });
  pdf.addImage(dataUrl, "PNG", 0, 0, width, height, undefined, "FAST");
  pdf.save(`${safeName(doc?.name)}-map.pdf`);
  return { width, height, scale };
}
