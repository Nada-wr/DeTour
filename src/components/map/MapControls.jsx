import { useEffect, useRef, useState } from "react";
import { useMap } from "react-leaflet";
import { DomEvent } from "leaflet";
import {
  Check,
  Compass,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Minus,
  MoreHorizontal,
  Plus,
  Redo2,
  Undo2,
} from "lucide-react";
import { HK_CENTER } from "@/lib/mapModel";
import { BASEMAPS, isBasemapUsable } from "@/lib/tiles";
import {
  WHEEL_STEP_INCREMENT,
  WHEEL_STEP_MAX,
  WHEEL_STEP_MIN,
  readWheelStep,
  subscribeWheelStep,
  writeWheelStep,
} from "@/lib/wheelZoom";
import { useLang } from "@/lib/i18n";
import { useMediaQuery } from "@/lib/useMediaQuery";

/* 44px square on every touch width (the 1024 breakpoint switches to the
   pointer-sized 36px), so the control stack is thumb-reachable on a phone. */
const btn =
  "grid h-11 w-11 place-items-center text-ink/75 transition hover:bg-ink/[0.06] hover:text-ink disabled:pointer-events-none disabled:opacity-25 min-[1024px]:h-9 min-[1024px]:w-9";

/** Circular base-map switcher sitting just above the undo / redo / zoom pill. */
function BasemapButton({ basemapId, onBasemapChange }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  // Wheel sensitivity lives outside React (see lib/wheelZoom) so the map's wheel
  // handler can pick up a change mid-gesture; the slider mirrors that store.
  const [wheelStep, setWheelStep] = useState(() => readWheelStep());
  useEffect(() => subscribeWheelStep(setWheelStep), []);

  // The panel is rendered inside the Leaflet map container, so without this a
  // drag on the slider would also drag the map — Leaflet's drag handler sits on
  // the container, i.e. above this panel in the bubble path. Leaflet's own
  // controls use the very same helpers for exactly this reason.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    DomEvent.disableClickPropagation(el);
    DomEvent.disableScrollPropagation(el);
    return () => {
      DomEvent.off(el, "mousedown touchstart dblclick contextmenu", DomEvent.stopPropagation);
      DomEvent.off(el, "wheel", DomEvent.stopPropagation);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="wl-export-hide relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t("底圖圖層")}
        aria-haspopup="true"
        aria-expanded={open}
        title={t("底圖圖層")}
        className={`grid h-11 w-11 place-items-center rounded-control border border-ink/10 bg-white/95 text-ink/75 shadow-[0_16px_36px_-18px_rgba(26,31,26,0.45)] backdrop-blur-xl transition hover:bg-white hover:text-ink ${
          open ? "text-ink" : ""
        }`}
      >
        <Layers className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t("底圖圖層")}
          className="wl-menu-in absolute bottom-11 right-0 z-[810] w-64 overflow-hidden rounded-card border border-ink/10 bg-white/97 p-1.5 shadow-[0_22px_48px_-20px_rgba(26,31,26,0.5)] backdrop-blur-xl"
        >
          <p className="px-2.5 pb-1.5 pt-1 text-micro font-semibold uppercase tracking-[0.14em] text-ink/75">
            {t("底圖圖層")}
          </p>
          {BASEMAPS.map((layer) => {
            const usable = isBasemapUsable(layer);
            const active = layer.id === basemapId;
            return (
              <button
                key={layer.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                disabled={!usable}
                onClick={() => {
                  if (!usable) return;
                  onBasemapChange?.(layer.id);
                  setOpen(false);
                }}
                className={`flex w-full items-start gap-2 rounded-card px-2.5 py-2 text-left transition ${
                  usable ? "hover:bg-ink/[0.05]" : "cursor-not-allowed opacity-45"
                } ${active ? "bg-ink/[0.06]" : ""}`}
              >
                <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center">
                  {active ? (
                    <Check className="h-3.5 w-3.5 text-ink" />
                  ) : !usable ? (
                    <Lock className="h-3 w-3 text-ink/75" />
                  ) : null}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold leading-tight text-ink">
                    {t(layer.label)}
                  </span>
                  <span className="mt-0.5 block text-body leading-snug text-ink/75">
                    {t(layer.hint)}
                  </span>
                </span>
              </button>
            );
          })}

          {/* Wheel sensitivity sits at the foot of the list, behind a rule, so
              the layer choices stay the first thing the eye lands on. */}
          <div className="mx-1 mt-1 border-t border-ink/10" />
          <div className="px-2 pb-1 pt-2">
            <div className="flex items-baseline justify-between gap-2">
              <span
                id="wl-wheel-step-label"
                className="text-micro font-semibold uppercase tracking-[0.14em] text-ink/75"
              >
                {t("滾輪縮放靈敏度")}
              </span>
              <span className="shrink-0 text-body font-semibold tabular-nums text-ink/75">
                {t("每格 {value} 級", { value: wheelStep.toFixed(2) })}
              </span>
            </div>
            <div className="py-2">
              <input
                type="range"
                className="wl-range"
                min={WHEEL_STEP_MIN}
                max={WHEEL_STEP_MAX}
                step={WHEEL_STEP_INCREMENT}
                value={wheelStep}
                onChange={(event) => setWheelStep(writeWheelStep(event.target.value))}
                aria-labelledby="wl-wheel-step-label"
                aria-valuetext={t("每格 {value} 級", { value: wheelStep.toFixed(2) })}
                title={t("滾輪縮放靈敏度")}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Screenshot helper sitting at the very top of the control stack: hides every
 * menu, panel and on-map control (see `body.ui-hidden` in index.css) so the map
 * can be captured by hand. While hidden, the toggle parks itself in the bottom
 * right corner, clear of the attribution strip, so tapping it again — or
 * pressing Esc — brings everything back.
 */
function ChromeToggle() {
  const { t } = useLang();
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    document.body.classList.toggle("ui-hidden", hidden);
    return () => document.body.classList.remove("ui-hidden");
  }, [hidden]);

  useEffect(() => {
    if (!hidden) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setHidden(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [hidden]);

  const label = hidden ? t("顯示所有選單及 UI") : t("隱藏所有選單及 UI");
  return (
    <button
      type="button"
      onClick={() => setHidden((prev) => !prev)}
      aria-label={label}
      aria-pressed={hidden}
      title={label}
      className={`grid h-11 w-11 place-items-center rounded-control border border-ink/10 bg-white/95 text-ink/75 shadow-[0_16px_36px_-18px_rgba(26,31,26,0.45)] backdrop-blur-xl transition hover:bg-white hover:text-ink ${
        hidden ? "fixed bottom-12 right-3 z-[900]" : ""
      }`}
    >
      {hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
    </button>
  );
}

/** Every secondary map action, behind one thumb-sized button on touch widths. */
function MoreMenu({ canUndo, canRedo, onUndo, onRedo, onZoomIn, onZoomOut, onRecenter }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  // The menu lives inside the Leaflet container: without this a tap on an item
  // would also start a map drag / wheel zoom.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    DomEvent.disableClickPropagation(el);
    DomEvent.disableScrollPropagation(el);
    return () => {
      DomEvent.off(el, "mousedown touchstart dblclick contextmenu", DomEvent.stopPropagation);
      DomEvent.off(el, "wheel", DomEvent.stopPropagation);
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex h-11 flex-col items-center justify-center gap-0.5 rounded-card text-body text-ink/75 transition hover:bg-ink/[0.06] hover:text-ink disabled:pointer-events-none disabled:opacity-25";

  const actions = [
    { key: "undo", icon: Undo2, label: t("復原"), onClick: onUndo, disabled: !canUndo },
    { key: "redo", icon: Redo2, label: t("重做"), onClick: onRedo, disabled: !canRedo },
    { key: "zoom-in", icon: Plus, label: t("放大"), onClick: onZoomIn },
    { key: "zoom-out", icon: Minus, label: t("縮小"), onClick: onZoomOut },
    { key: "recenter", icon: Compass, label: t("全港"), onClick: onRecenter },
  ];

  return (
    <div ref={wrapRef} className="wl-export-hide relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t("地圖操作")}
        aria-haspopup="true"
        aria-expanded={open}
        title={t("地圖操作")}
        className={`grid h-11 w-11 place-items-center rounded-control border border-ink/10 bg-white/95 text-ink/75 shadow-[0_16px_36px_-18px_rgba(26,31,26,0.45)] backdrop-blur-xl transition hover:bg-white hover:text-ink ${
          open ? "text-ink" : ""
        }`}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t("地圖操作")}
          className="wl-menu-in absolute bottom-full right-0 z-[810] mb-1.5 w-[204px] rounded-card border border-ink/10 bg-white/97 p-1.5 shadow-[0_22px_48px_-20px_rgba(26,31,26,0.5)] backdrop-blur-xl"
        >
          <p className="px-1.5 pb-1 pt-0.5 text-micro font-semibold uppercase tracking-[0.14em] text-ink/75">
            {t("地圖操作")}
          </p>
          <div className="grid grid-cols-3 gap-1">
            {actions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.key}
                  type="button"
                  role="menuitem"
                  disabled={action.disabled}
                  onClick={() => {
                    action.onClick?.();
                    setOpen(false);
                  }}
                  className={item}
                >
                  <Icon className="h-4 w-4" />
                  <span className="leading-none">{action.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function MapControls({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  basemapId,
  onBasemapChange,
}) {
  const { t } = useLang();
  const map = useMap();
  const isWide = useMediaQuery("(min-width: 1024px)");
  const recenter = () => map.setView(HK_CENTER, 12);
  return (
    <div className="absolute bottom-20 right-3 z-[800] flex flex-col items-center gap-1.5 min-[1024px]:bottom-4 min-[1024px]:right-[380px]">
      <ChromeToggle />
      <BasemapButton basemapId={basemapId} onBasemapChange={onBasemapChange} />
      {isWide ? (
        <div className="wl-export-hide flex flex-col overflow-hidden rounded-control border border-ink/10 bg-white/95 shadow-[0_16px_36px_-18px_rgba(26,31,26,0.45)] backdrop-blur-xl">
          <button
            type="button"
            className={btn}
            onClick={onUndo}
            disabled={!canUndo}
            aria-label={t("復原")}
            title={t("復原")}
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <span className="mx-auto h-px w-5 bg-ink/10" />
          <button
            type="button"
            className={btn}
            onClick={onRedo}
            disabled={!canRedo}
            aria-label={t("重做")}
            title={t("重做")}
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <span className="mx-auto h-px w-5 bg-ink/10" />
          <button
            type="button"
            className={btn}
            onClick={() => map.zoomIn()}
            aria-label={t("放大")}
            title={t("放大")}
          >
            <Plus className="h-4 w-4" />
          </button>
          <span className="mx-auto h-px w-5 bg-ink/10" />
          <button
            type="button"
            className={btn}
            onClick={() => map.zoomOut()}
            aria-label={t("縮小")}
            title={t("縮小")}
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="mx-auto h-px w-5 bg-ink/10" />
          <button
            type="button"
            className={btn}
            onClick={recenter}
            aria-label={t("回到全港視圖")}
            title={t("回到全港視圖")}
          >
            <Compass className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <MoreMenu
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={onUndo}
          onRedo={onRedo}
          onZoomIn={() => map.zoomIn()}
          onZoomOut={() => map.zoomOut()}
          onRecenter={recenter}
        />
      )}
    </div>
  );
}
