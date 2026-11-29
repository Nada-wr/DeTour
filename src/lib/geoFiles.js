import {
  HK_CENTER,
  PALETTE,
  makeAnnotation,
  makeRoute,
  makeShape,
  shapeRadius,
} from "./mapModel";
import { tGlobal } from "@/lib/i18n";

const clampNum = (value, min, max, fallback) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

const pad = (n) => n.toString(16).padStart(2, "0");

const hexToKml = (hex, opacity = 1) => {
  const clean = String(hex || "#000000").replace("#", "");
  const r = clean.slice(0, 2) || "00";
  const g = clean.slice(2, 4) || "00";
  const b = clean.slice(4, 6) || "00";
  return `${pad(Math.round(clampNum(opacity, 0, 1, 1) * 255))}${b}${g}${r}`.toLowerCase();
};

const kmlToHex = (kml) => {
  if (!kml || kml.length < 6) return "#12140F";
  const b = kml.slice(2, 4);
  const g = kml.slice(4, 6);
  const r = kml.slice(6, 8);
  return `#${r}${g}${b}`.toUpperCase();
};

const kmlAlpha = (kml) => {
  if (!kml || kml.length < 8) return 0.92;
  const a = parseInt(kml.slice(0, 2), 16);
  if (!Number.isFinite(a)) return 0.92;
  return clampNum(a / 255, 0.05, 1, 0.92);
};

const xmlEsc = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const normalizeDash = (dash, dashArray) => {
  if (["solid", "dash", "dot", "dashdot"].includes(dash)) return dash;
  if (dashArray) return "dash";
  return "solid";
};

function viewFor(points) {
  if (!points.length) return { center: HK_CENTER, zoom: 12 };
  const lats = points.map((p) => p[0]);
  const lngs = points.map((p) => p[1]);
  const center = [
    (Math.min(...lats) + Math.max(...lats)) / 2,
    (Math.min(...lngs) + Math.max(...lngs)) / 2,
  ];
  const span = Math.max(
    Math.max(...lats) - Math.min(...lats),
    Math.max(...lngs) - Math.min(...lngs),
    0.004,
  );
  const zoom = Math.min(17, Math.max(10, Math.round(Math.log2(360 / (span * 1.6)))));
  return { center, zoom };
}

const toLngLat = ([lat, lng]) => [lng, lat];

function shapeRing(shape) {
  const [[lat1, lng1], [lat2, lng2]] = shape.points;
  return [
    [lng1, lat1],
    [lng2, lat1],
    [lng2, lat2],
    [lng1, lat2],
    [lng1, lat1],
  ];
}

function circleRing(center, radiusM, steps = 48) {
  const [lat, lng] = center;
  const safeRadius = Math.max(radiusM, 5);
  const dLat = safeRadius / 111320;
  const dLng = safeRadius / (111320 * Math.cos((lat * Math.PI) / 180));
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = (index / steps) * Math.PI * 2;
    return [lng + dLng * Math.cos(angle), lat + dLat * Math.sin(angle)];
  });
}

function shapeGeometry(shape) {
  const points = shape.points || [];
  // The cross is a single-spot marker, so it exports as a Point like the dot.
  if (shape.kind === "circle" || shape.kind === "point" || shape.kind === "cross") {
    return { type: "Point", coordinates: toLngLat(points[0]) };
  }
  if (shape.kind === "rect") return { type: "Polygon", coordinates: [shapeRing(shape)] };
  return { type: "LineString", coordinates: points.map(toLngLat) };
}

const ringBounds = (ring) => {
  const lats = ring.map(([lat]) => lat);
  const lngs = ring.map(([, lng]) => lng);
  return [
    [Math.min(...lats), Math.min(...lngs)],
    [Math.max(...lats), Math.max(...lngs)],
  ];
};

function ringCenter(ring) {
  if (!ring || ring.length < 3) return null;
  const [[south, west], [north, east]] = ringBounds(ring);
  return [(south + north) / 2, (west + east) / 2];
}

function ringCorners(ring) {
  if (!ring || ring.length < 3) return null;
  return ringBounds(ring);
}

const eastOf = ([lat, lng], radiusM) => [
  lat,
  lng + Math.max(radiusM, 5) / (111320 * Math.cos((lat * Math.PI) / 180)),
];

function shapeFromGeoJSON(props, geometry, index) {
  const kind = props.shapeKind;
  let points = [];

  if (geometry.type === "Point") {
    const [lng, lat] = geometry.coordinates || [];
    if (Number.isFinite(lat) && Number.isFinite(lng)) points = [[lat, lng]];
  } else if (geometry.type === "LineString") {
    points = (geometry.coordinates || []).map(([lng, lat]) => [lat, lng]);
  } else if (geometry.type === "Polygon") {
    const ring = (geometry.coordinates?.[0] || []).map(([lng, lat]) => [lat, lng]);
    if (kind === "rect") {
      points = ringCorners(ring) || [];
    } else if (kind === "circle") {
      const center = ringCenter(ring);
      if (center) points = [center, eastOf(center, Number(props.radiusM) || 80)];
    }
  }

  if (!points.length) return null;
  if (kind === "point" || kind === "cross") points = [points[0]];
  if (kind === "circle" && points.length === 1) {
    points = [points[0], eastOf(points[0], Number(props.radiusM) || 80)];
  }

  return {
    ...makeShape(kind, points, index),
    color: props.color || PALETTE[index % PALETTE.length],
    weight: clampNum(props.weight, 1, 20, 3),
    opacity: clampNum(props.opacity, 0.05, 1, 0.95),
    filled: props.filled !== false,
    label: {
      text: props.label || "",
      show: props.labelShow !== false,
      size: clampNum(props.labelSize, 8, 48, 13),
      color: props.labelColor || "#12140F",
    },
  };
}

export function docToGeoJSON(doc) {
  const features = [
    ...doc.routes.map((route) => ({
      type: "Feature",
      properties: {
        kind: "route",
        name: route.name,
        color: route.color,
        weight: route.weight,
        dash: route.dash,
        opacity: route.opacity,
        showLabel: route.showLabel,
      },
      geometry: {
        type: "LineString",
        coordinates: route.points.map(([lat, lng]) => [lng, lat]),
      },
    })),
    ...doc.annotations.map((note) => ({
      type: "Feature",
      properties: {
        kind: "annotation",
        text: note.text,
        color: note.color,
        fontSize: note.fontSize,
        rotation: note.rotation,
        autoScale: note.autoScale,
      },
      geometry: { type: "Point", coordinates: [note.lng, note.lat] },
    })),
    ...doc.shapes.map((shape) => ({
      type: "Feature",
      properties: {
        kind: "shape",
        shapeKind: shape.kind,
        color: shape.color,
        weight: shape.weight,
        opacity: shape.opacity,
        filled: shape.filled !== false,
        label: shape.label?.text || "",
        labelShow: shape.label?.show !== false,
        labelSize: shape.label?.size,
        labelColor: shape.label?.color,
        radiusM: shape.kind === "circle" ? Math.round(shapeRadius(shape)) : undefined,
      },
      geometry: shapeGeometry(shape),
    })),
  ];
  return JSON.stringify({ type: "FeatureCollection", name: doc.name, features }, null, 2);
}

export function docToKML(doc) {
  const styles = doc.routes
    .map(
      (route, index) =>
        `  <Style id="wl-route-${index}"><LineStyle><color>${hexToKml(
          route.color,
          route.opacity,
        )}</color><width>${route.weight}</width></LineStyle></Style>`,
    )
    .concat(
      doc.shapes.map(
        (shape, index) =>
          `  <Style id="wl-shape-${index}"><LineStyle><color>${hexToKml(
            shape.color,
            shape.opacity,
          )}</color><width>${shape.weight}</width></LineStyle><PolyStyle><color>${hexToKml(
            shape.color,
            shape.filled !== false ? 0.3 : 0,
          )}</color></PolyStyle></Style>`,
      ),
    )
    .join("\n");

  const routes = doc.routes
    .map(
      (route, index) => `  <Placemark>
    <name>${xmlEsc(route.name)}</name>
    <styleUrl>#wl-route-${index}</styleUrl>
    <ExtendedData>
      <Data name="wayline.kind"><value>route</value></Data>
      <Data name="wayline.dash"><value>${xmlEsc(route.dash)}</value></Data>
      <Data name="wayline.showLabel"><value>${route.showLabel ? "true" : "false"}</value></Data>
    </ExtendedData>
    <LineString><tessellate>1</tessellate><coordinates>${route.points
      .map(([lat, lng]) => `${lng.toFixed(6)},${lat.toFixed(6)},0`)
      .join(" ")}</coordinates></LineString>
  </Placemark>`,
    )
    .join("\n");

  const notes = doc.annotations
    .map(
      (note) => `  <Placemark>
    <name>${xmlEsc(note.text)}</name>
    <Style><IconStyle><color>${hexToKml(note.color, 1)}</color><scale>0.7</scale></IconStyle><LabelStyle><color>${hexToKml(
      note.color,
      1,
    )}</color></LabelStyle></Style>
    <ExtendedData>
      <Data name="wayline.kind"><value>annotation</value></Data>
      <Data name="wayline.fontSize"><value>${note.fontSize}</value></Data>
      <Data name="wayline.rotation"><value>${note.rotation}</value></Data>
      <Data name="wayline.autoScale"><value>${note.autoScale ? "true" : "false"}</value></Data>
    </ExtendedData>
    <Point><coordinates>${note.lng.toFixed(6)},${note.lat.toFixed(6)},0</coordinates></Point>
  </Placemark>`,
    )
    .join("\n");

  const shapes = doc.shapes
    .map((shape, index) => {
      const label = shape.label || {};
      let geometryMarkup;

      if (shape.kind === "circle") {
        const ring = circleRing(shape.points[0], shapeRadius(shape));
        geometryMarkup = `<Polygon><outerBoundaryIs><LinearRing><coordinates>${ring
          .map(([lng, lat]) => `${lng.toFixed(6)},${lat.toFixed(6)},0`)
          .join(" ")}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
      } else if (shape.kind === "rect") {
        geometryMarkup = `<Polygon><outerBoundaryIs><LinearRing><coordinates>${shapeRing(shape)
          .map(([lng, lat]) => `${lng.toFixed(6)},${lat.toFixed(6)},0`)
          .join(" ")}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
      } else if (shape.kind === "point" || shape.kind === "cross") {
        geometryMarkup = `<Point><coordinates>${shape.points[0][1].toFixed(6)},${shape.points[0][0].toFixed(6)},0</coordinates></Point>`;
      } else {
        geometryMarkup = `<LineString><tessellate>1</tessellate><coordinates>${shape.points
          .map(([lat, lng]) => `${lng.toFixed(6)},${lat.toFixed(6)},0`)
          .join(" ")}</coordinates></LineString>`;
      }

      return `  <Placemark>
    <name>${xmlEsc(label.text || "")}</name>
    <styleUrl>#wl-shape-${index}</styleUrl>
    <ExtendedData>
      <Data name="wayline.kind"><value>shape</value></Data>
      <Data name="wayline.shapeKind"><value>${xmlEsc(shape.kind)}</value></Data>
      <Data name="wayline.labelShow"><value>${label.show !== false ? "true" : "false"}</value></Data>
      <Data name="wayline.labelSize"><value>${label.size ?? 13}</value></Data>
      <Data name="wayline.labelColor"><value>${xmlEsc(label.color || "#12140F")}</value></Data>
      <Data name="wayline.radiusM"><value>${Math.round(shapeRadius(shape))}</value></Data>
    </ExtendedData>
    ${geometryMarkup}
  </Placemark>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>${xmlEsc(doc.name)}</name>
${styles}
${routes}
${notes}
${shapes}
</Document>
</kml>`;
}

export function downloadFile(filename, text, mime) {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function parseKmlCoords(text) {
  return String(text || "")
    .trim()
    .split(/\s+/)
    .map((chunk) => {
      const [lng, lat] = chunk.split(",").map(Number);
      return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
    })
    .filter(Boolean);
}

function parseKML(text, fallbackName) {
  const xml = new DOMParser().parseFromString(text, "text/xml");
  if (xml.getElementsByTagName("parsererror").length) {
    throw new Error(tGlobal("KML 檔案格式無法解析"));
  }
  const first = (node, tag) => node.getElementsByTagNameNS("*", tag)[0] || null;
  const docName = first(xml, "name")?.textContent?.trim() || fallbackName;

  const stylesById = {};
  Array.from(xml.getElementsByTagNameNS("*", "Style")).forEach((style) => {
    const id = style.getAttribute("id");
    if (id) stylesById[`#${id}`] = style;
  });

  const routes = [];
  const annotations = [];
  const shapes = [];
  const allPoints = [];

  Array.from(xml.getElementsByTagNameNS("*", "Placemark")).forEach((placemark) => {
    const name = first(placemark, "name")?.textContent?.trim() || "";
    const styleUrl = first(placemark, "styleUrl")?.textContent?.trim();
    const styleEl = first(placemark, "Style") || (styleUrl ? stylesById[styleUrl] : null) || null;

    const ext = {};
    Array.from(placemark.getElementsByTagNameNS("*", "Data")).forEach((data) => {
      const key = data.getAttribute("name");
      const value = data.getElementsByTagNameNS("*", "value")[0]?.textContent;
      if (key) ext[key] = value;
    });

    const lineStyle = styleEl ? first(styleEl, "LineStyle") : null;
    const lineColor = lineStyle ? first(lineStyle, "color")?.textContent : null;
    const lineWidth = lineStyle ? first(lineStyle, "width")?.textContent : null;

    const coordsEls = Array.from(placemark.getElementsByTagNameNS("*", "coordinates"));
    const lineCoords = coordsEls.find((el) => el.parentNode?.localName === "LineString");
    const pointCoords = coordsEls.find((el) => el.parentNode?.localName === "Point");
    const polyCoords = coordsEls.find((el) => el.parentNode?.localName === "LinearRing");

    if (ext["wayline.kind"] === "shape") {
      const kind = ext["wayline.shapeKind"] || "line";
      const index = shapes.length;
      let points = [];

      if (kind === "circle") {
        const center = polyCoords
          ? ringCenter(parseKmlCoords(polyCoords.textContent))
          : pointCoords
            ? parseKmlCoords(pointCoords.textContent)[0]
            : null;
        if (center) {
          points = [center, eastOf(center, clampNum(ext["wayline.radiusM"], 1, 20000, 80))];
        }
      } else if (kind === "rect") {
        points = ringCorners(parseKmlCoords(polyCoords?.textContent)) || [];
      } else if (kind === "point" || kind === "cross") {
        const [point] = pointCoords ? parseKmlCoords(pointCoords.textContent) : [];
        if (point) points = [point];
      } else {
        points = lineCoords ? parseKmlCoords(lineCoords.textContent) : [];
      }

      if (points.length) {
        shapes.push({
          ...makeShape(kind, points, index),
          color: lineColor ? kmlToHex(lineColor) : PALETTE[index % PALETTE.length],
          weight: clampNum(lineWidth, 1, 20, 3),
          opacity: lineColor ? kmlAlpha(lineColor) : 0.95,
          filled: true,
          label: {
            text: name || "",
            show: ext["wayline.labelShow"] !== "false",
            size: clampNum(ext["wayline.labelSize"], 8, 48, 13),
            color: ext["wayline.labelColor"] || "#12140F",
          },
        });
        allPoints.push(...points);
      }
      return;
    }

    if (lineCoords) {
      const points = parseKmlCoords(lineCoords.textContent);
      if (points.length >= 2) {
        const index = routes.length;
        routes.push({
          ...makeRoute(index, points),
          name: name || tGlobal("路線 {n}", { n: index + 1 }),
          color: lineColor ? kmlToHex(lineColor) : PALETTE[index % PALETTE.length],
          weight: clampNum(lineWidth, 1, 20, 4),
          opacity: lineColor ? kmlAlpha(lineColor) : 0.92,
          dash: normalizeDash(ext["wayline.dash"]),
          showLabel: ext["wayline.showLabel"] !== "false",
        });
        allPoints.push(...points);
      }
    } else if (pointCoords) {
      const [point] = parseKmlCoords(pointCoords.textContent);
      if (point) {
        const iconColor = styleEl
          ? first(first(styleEl, "IconStyle") || styleEl, "color")?.textContent
          : null;
        annotations.push({
          ...makeAnnotation(point),
          text: ext["wayline.text"] || name || tGlobal("文字註解"),
          color: kmlToHex(iconColor || lineColor || "ff000000"),
          fontSize: clampNum(ext["wayline.fontSize"], 2, 72, 14),
          rotation: clampNum(ext["wayline.rotation"], -180, 180, 0),
          autoScale: ext["wayline.autoScale"] !== "false",
        });
        allPoints.push(point);
      }
    }
  });

  if (!routes.length && !annotations.length && !shapes.length) {
    throw new Error(tGlobal("檔案內沒有可匯入的路線、圖形或註解"));
  }

  return {
    name: docName || fallbackName,
    routes,
    annotations,
    shapes,
    view: viewFor(allPoints),
  };
}

function parseGeoJSON(text, fallbackName) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(tGlobal("GeoJSON 檔案格式無法解析"));
  }
  const features =
    data?.type === "FeatureCollection"
      ? data.features || []
      : data?.type === "Feature"
        ? [data]
        : [];

  const routes = [];
  const annotations = [];
  const shapes = [];
  const allPoints = [];

  const addLine = (coords, props) => {
    const points = (coords || [])
      .filter((c) => Array.isArray(c) && c.length >= 2)
      .map(([lng, lat]) => [Number(lat), Number(lng)])
      .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
    if (points.length < 2) return;
    const index = routes.length;
    routes.push({
      ...makeRoute(index, points),
      name: props.name || props.title || tGlobal("路線 {n}", { n: index + 1 }),
      color: props.color || props.stroke || PALETTE[index % PALETTE.length],
      weight: clampNum(props.weight ?? props.strokeWidth, 1, 20, 4),
      opacity: clampNum(props.opacity ?? props.strokeOpacity, 0.05, 1, 0.92),
      dash: normalizeDash(props.dash, props.dashArray),
      showLabel: props.showLabel !== false,
    });
    allPoints.push(...points);
  };

  features.forEach((feature) => {
    const props = feature?.properties || {};
    const geometry = feature?.geometry;
    if (!geometry) return;

    if (props.kind === "shape" && props.shapeKind) {
      const shape = shapeFromGeoJSON(props, geometry, shapes.length);
      if (shape) {
        shapes.push(shape);
        allPoints.push(...shape.points);
      }
      return;
    }

    if (geometry.type === "LineString") {
      addLine(geometry.coordinates, props);
    } else if (geometry.type === "MultiLineString") {
      (geometry.coordinates || []).forEach((line) => addLine(line, props));
    } else if (geometry.type === "Point") {
      const [lng, lat] = geometry.coordinates || [];
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      annotations.push({
        ...makeAnnotation([lat, lng]),
        text: props.text || props.name || props.label || tGlobal("文字註解"),
        color: props.color || props.stroke || "#12140F",
        fontSize: clampNum(props.fontSize ?? props.size, 2, 72, 14),
        rotation: clampNum(props.rotation, -180, 180, 0),
        autoScale: props.autoScale !== false,
      });
      allPoints.push([lat, lng]);
    }
  });

  if (!routes.length && !annotations.length && !shapes.length) {
    throw new Error(tGlobal("檔案內沒有可匯入的路線、圖形或註解"));
  }

  return {
    name: data?.name || fallbackName,
    routes,
    annotations,
    shapes,
    view: viewFor(allPoints),
  };
}

export function parseGeoFile(text, filename = tGlobal("匯入地圖")) {
  const fallbackName = filename.replace(/\.[^.]+$/, "") || tGlobal("匯入地圖");
  const trimmed = String(text || "").trim();
  if (!trimmed) throw new Error(tGlobal("檔案是空的"));
  if (trimmed.startsWith("<")) return parseKML(trimmed, fallbackName);
  return parseGeoJSON(trimmed, fallbackName);
}