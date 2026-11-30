import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const LS_KEY = "detour:lang";

/* ---------------------------------------------------------------
 * English dictionary. Keys are the original Traditional Chinese
 * strings used across the UI, so every lookup falls back to the
 * Chinese copy when a translation is missing.
 * ------------------------------------------------------------- */
const EN = {
  "{n} 分鐘": "{n} min",
  "{h} 小時 {m} 分": "{h} h {m} min",
  "檔案是空的": "The file is empty",

  /* ---- brand ---- */
  "繪路": "De tour",
  "香港改道路線地圖": "Hong Kong detour route map",
  "替代路線繪製工具": "De tour",
  "因應道路工程而改道的實用替代路線繪製小工具":
    "A practical detour-route drawing tool for road works",

  /* ---- layer panel ---- */
  "路線與註解": "Routes & annotations",
  "點選項目即可調整顏色與樣式": "Select an item to adjust its colour and style",
  "路線": "Route",
  "關閉": "Close",
  "路線 · {n}": "Routes · {n}",
  "圖形 · {n}": "Shapes · {n}",
  "文字註解 · {n}": "Annotations · {n}",
  "尚未有路線": "No routes yet",
  "按下方「新增路線」，在地圖點選起點與終點":
    "Tap “New route” below, then pick the start and end points on the map",
  "尚未有圖形": "No shapes yet",
  "按下方「新增圖形」加入圓形、箭頭等":
    "Tap “New shape” below to add circles, arrows and more",
  "尚未有註解": "No annotations yet",
  "按下方「新增文字」放置": "Tap “Add text” below to place one",
  "行車路線由 OpenStreetMap 路網即時計算":
    "Driving routes are calculated live from the OpenStreetMap road network",

  /* ---- tool dock ---- */
  "正在規劃行車路線…": "Planning the driving route…",
  "點擊地圖設定終點": "Tap the map to set the end point",
  "點擊地圖設定起點": "Tap the map to set the start point",
  "取消": "Cancel",
  "完成圖形": "Finish shape",
  "點擊地圖放置文字": "Tap the map to place text",
  "新增路線": "New route",
  "新增圖形": "New shape",
  "新增文字": "Add text",
  "選擇圖形": "Choose a shape",

  /* ---- route editing ---- */
  "點擊地圖加入途經點": "Tap the map to add a stop",
  "點擊地圖繼續加點，連按兩下完成": "Keep tapping to add stops · double tap to finish",
  "完成路線": "Finish route",
  "點選途經點，連按兩下完成": "Pick stops, then double tap to finish",
  "已新增途經點": "Stop added",
  "已刪除途經點": "Stop removed",
  "路線至少要保留起點與終點": "A route needs at least a start and an end",
  "請先在地圖點選至少兩個途經點": "Pick at least two stops on the map first",
  "路線已建立，可拖動途經點調整": "Route created — drag any stop to fine-tune it",
  "無法規劃行車路線，請再點選一次途經點":
    "Could not plan the driving route — pick the stop again",
  "無法規劃行車路線，請調整途經點":
    "Could not plan the driving route — adjust the stops",
  "顯示所有標籤": "Show all labels",
  "隱藏所有標籤": "Hide all labels",
  "標籤": "Labels",
  "新增途經點": "Add stop",
  "刪除途經點": "Remove stop",

  /* ---- route card ---- */
  "點選起點與終點": "Pick the start and end points",
  "公里": "km",
  "約": "approx.",
  "選取路線": "Select route",
  "未命名路線": "Untitled route",
  "隱藏路線": "Hide route",
  "顯示路線": "Show route",
  "刪除路線": "Delete route",
  "重新選點": "Re-pick points",

  /* ---- annotation card ---- */
  "選取註解": "Select annotation",
  "（空白註解）": "(Empty annotation)",
  "顯示註解": "Show annotation",
  "隱藏註解": "Hide annotation",
  "刪除註解": "Delete annotation",
  "輸入註解文字": "Enter annotation text",

  /* ---- shape card ---- */
  "選取圖形": "Select shape",
  "隱藏標籤": "Hide label",
  "顯示標籤": "Show label",
  "隱藏圖形": "Hide shape",
  "顯示圖形": "Show shape",
  "刪除圖形": "Delete shape",
  "圖形顏色": "Shape colour",
  "填充顏色": "Fill colour",
  "尺寸": "Size",
  "線條粗細": "Line weight",
  "透明度": "Opacity",
  "標籤字體大小": "Label size",
  "標籤顏色": "Label colour",
  "顏色": "Colour",
  "線條樣式": "Line style",
  "顯示名稱標籤": "Show name label",
  "字體大小": "Font size",
  "文字方向": "Text direction",
  "隨縮放調整大小": "Scale with zoom",
  "放大時文字同步放大，維持可讀性":
    "Text grows as you zoom in so it stays legible",
  "自訂顏色": "Custom colour",
  "{name}標籤": "{name} label",

  /* ---- dash presets ---- */
  "箭頭線": "Arrow line",
  "長虛線": "Long dash",

  /* ---- shape kinds ---- */
  "圓形": "Circle",
  "叉號": "Cross",
  "點選叉號位置": "Tap where the cross goes",
  "方形": "Square",
  "標點": "Marker",
  "箭頭": "Arrow",
  "直線": "Line",
  "折線": "Polyline",
  "點選圓心": "Tap the centre",
  "點選圓的半徑": "Tap the edge to set the radius",
  "點選一個角": "Tap one corner",
  "點選對角": "Tap the opposite corner",
  "點選標示位置": "Tap to place the marker",
  "點選箭頭起點": "Tap the arrow tail",
  "點選箭頭指向": "Tap where the arrow points",
  "點選起點": "Tap the start point",
  "點選終點": "Tap the end point",
  "逐點點擊，完成後按「完成圖形」":
    "Tap point by point, then press “Finish shape”",

  /* ---- dash presets ---- */
  "實線": "Solid",
  "虛線": "Dashed",
  "點線": "Dotted",
  "點劃線": "Dash-dot",

  /* ---- doc panel ---- */
  "未命名地圖": "Untitled map",
  "{n} 條路線": "{n} routes",
  "{n} 個註解": "{n} annotations",
  "刪除地圖": "Delete map",
  "已匯入「{name}」": "Imported “{name}”",
  "匯入失敗，請確認檔案格式": "Import failed — please check the file format",
  "目前地圖沒有內容可匯出": "There is nothing on this map to export",
  "已匯出 {format} 檔案": "Exported {format} file",
  "目前方案": "Current plan",
  "我的地圖": "My maps",
  "新增": "New",
  "匯入 KML / GeoJSON": "Import KML / GeoJSON",
  "匯出快照": "Export snapshot",
  "匯入快照": "Import snapshot",
  "自動儲存於此裝置 · 底圖資料 © 地政總署 GeoInfo Map":
    "Auto-saved on this device · Basemap data © Lands Department GeoInfo Map",
  "自動儲存於此裝置 · 底圖可切換，版權見地圖右下角":
    "Auto-saved on this device · Basemap is switchable, credits shown at the bottom right",

  "隱藏所有選單及 UI": "Hide all menus & UI",
  "顯示所有選單及 UI": "Show all menus & UI",

  /* ---- basemap switcher ---- */
  "底圖圖層": "Base map",
  "滾輪縮放靈敏度": "Wheel zoom sensitivity",
  "每格 {value} 級": "{value} level per notch",
  "地政署矢量地形圖": "Lands Department vector base",
  "地政署影像地圖": "Lands Department imagery",
  "OpenStreetMap": "OpenStreetMap",
  "OpenFreeMap Positron": "OpenFreeMap Positron",
  "OpenFreeMap Bright": "OpenFreeMap Bright",
  "向量圖磚，道路與地名清晰": "Vector tiles with crisp roads and place names",
  "航拍影像，適合標示實地位置": "Aerial imagery for locating on-the-ground features",
  "開放街圖，覆蓋全球": "Open map of the world, community maintained",
  "淺色矢量底圖，線條柔和，適合疊加路線":
    "Light vector basemap, soft lines that keep routes readable",
  "彩色矢量底圖，地物分明，適合匯報":
    "Colourful vector basemap with clearly separated features",
  "© OpenStreetMap 貢獻者": "© OpenStreetMap contributors",
  "© OpenFreeMap © OpenMapTiles · 資料 © OpenStreetMap 貢獻者":
    "© OpenFreeMap © OpenMapTiles · Data © OpenStreetMap contributors",

  /* ---- workspace / map ---- */
  "地圖文件": "Maps",
  "圖層": "Layers",
  "載入地圖": "Loading map",
  "放大": "Zoom in",
  "縮小": "Zoom out",
  "回到全港視圖": "Back to Hong Kong view",
  "底圖 © 地政總署 GeoInfo Map": "Basemap © Lands Department GeoInfo Map",
  "復原": "Undo",
  "重做": "Redo",
  "上移一層": "Move up one layer",
  "下移一層": "Move down one layer",

  /* ---- data layer ---- */
  "改道方案 {n}": "Detour plan {n}",
  "新註解": "New annotation",
  "找不到可行路線": "No drivable route found",
  "無法規劃行車路線，請再點選一次終點":
    "Could not plan the driving route — please pick the end point again",
  "KML 檔案格式無法解析": "Unable to parse the KML file",
  "GeoJSON 檔案格式無法解析": "Unable to parse the GeoJSON file",
  "檔案內沒有可匯入的路線、圖形或註解":
    "The file contains no routes, shapes or annotations to import",
  "路線 {n}": "Route {n}",
  "原定路線": "Original route",
  "替代路線 {n}": "Diversion {n}",
  "替代路線": "Diversion",
  "工程位置": "Worksite",
  "尚未指定工程位置": "No worksite yet",
  "尚未繪製替代路線": "Diversion not drawn yet",
  "選擇工程位置": "Pick worksite",
  "清除工程位置": "Clear worksite",
  "重新規劃替代路線": "Re-plan diversion",
  "新增路線類型": "New route type",
  "手動新增": "Add manually",
  "自動新增": "Add automatically",
  "手動新增：自行在地圖點選途經點": "Manual — pick the stops yourself on the map",
  "自動新增：在原定路線點選工程位置，自動繞行":
    "Automatic — tap a worksite on the original route and let the diversion be routed around it",
  "請在原定路線上點選工程位置": "Please tap a worksite on the original route",
  "原定路線尚未完成，無法產生替代路線":
    "The original route is not finished yet, so no diversion can be generated",
  "請先點選工程位置": "Pick the worksite first",
  "替代路線仍然穿過工程位置，請再試一次":
    "The diversion still crosses the worksite — please try again",
  "替代路線的起點或終點偏離原定路線，請再試一次":
    "The diversion's start or end drifted away from the original route — please try again",
  "找不到可繞開工程位置的行車路線，請重新選點":
    "No road route around that worksite was found — please pick another spot",
  "無法自動規劃替代路線，請手動繪製":
    "No automatic diversion was possible — please draw it by hand",
  "無法產生替代路線，請檢查網絡後重試":
    "Could not generate the diversion — check the connection and try again",
  "規劃失敗 ，請手動選擇。": "Planning failed — please choose the route manually.",
  "正在規劃替代路線…": "Planning the diversion…",
  "已產生替代路線": "Diversion created",
  "在地圖上點選工程位置": "Tap the worksite on the map",
  "第 {n} 條": "No. {n}",
  "文字註解": "Text annotation",
  "匯入地圖": "Imported map",
  "地圖操作": "Map actions",
  "已儲存 · {time}": "Saved · {time}",
  "已儲存 · {time} · 底圖資料 © 地政總署 GeoInfo Map":
    "Saved · {time} · Basemap © Lands Department GeoInfo Map",
  "已建立新地圖": "New map created",
  "已刪除地圖": "Map deleted",
  "已切換至「{name}」": "Switched to “{name}”",
};

/* ---------------------------------------------------------------
 * Module-level language so non-React modules (lib/*.js) can use
 * the same translator.
 * ------------------------------------------------------------- */
let currentLang = "zh";

export function setI18nLang(next) {
  currentLang = next === "en" ? "en" : "zh";
}

export function translate(lang, key, vars) {
  const source = EN[key];
  let out = lang === "en" && typeof source === "string" ? source : key;
  if (vars) {
    for (const name of Object.keys(vars)) {
      out = out.split(`{${name}}`).join(String(vars[name]));
    }
  }
  return out;
}

/** Translate with the language currently active outside React. */
export function tGlobal(key, vars) {
  return translate(currentLang, key, vars);
}

const LangContext = createContext(null);

function readInitialLang() {
  if (typeof window === "undefined") return "zh";
  try {
    const saved = window.localStorage.getItem(LS_KEY);
    if (saved === "zh" || saved === "en") return saved;
  } catch {
    /* ignore private-mode failures */
  }
  const nav = window.navigator?.language || "";
  return /^en/i.test(nav) ? "en" : "zh";
}

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => {
    const initial = readInitialLang();
    setI18nLang(initial);
    return initial;
  });

  useEffect(() => {
    setI18nLang(lang);
    try {
      window.localStorage.setItem(LS_KEY, lang);
    } catch {
      /* ignore */
    }
    const html = document.documentElement;
    html.lang = lang === "en" ? "en" : "zh-Hant";
    document.title =
      lang === "en"
        ? "De tour — Detour route drawing tool"
        : "De tour — 替代路線繪製工具";
  }, [lang]);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);

  const value = useMemo(
    () => ({
      lang,
      isEn: lang === "en",
      setLang,
      toggle: () => setLang((prev) => (prev === "en" ? "zh" : "en")),
      t,
    }),
    [lang, t],
  );

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) {
    // Safety net: components rendered outside the provider still work.
    return {
      lang: currentLang,
      isEn: currentLang === "en",
      setLang: () => {},
      toggle: () => {},
      t: tGlobal,
    };
  }
  return ctx;
}

export default LangProvider;
