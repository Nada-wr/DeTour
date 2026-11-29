import { useEffect, useState } from "react";
import { Check, Loader2, Route as RouteIcon, Shapes, Type, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { shapeKind } from "@/lib/mapModel";
import ShapeMenu from "./ShapeMenu";
import { useLang } from "@/lib/i18n";

function DockBtn({ icon, label, children, onClick, primary, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={typeof label === "string" ? label : undefined}
      title={typeof label === "string" ? label : undefined}
      className={cn(
        "wl-dock-btn flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] transition",
        primary
          ? "bg-[#2F6B4F] font-medium text-white hover:bg-[#285c43]"
          : "text-[#1A1F1A]/65 hover:bg-[#1A1F1A]/[0.06] hover:text-[#1A1F1A]",
        disabled && "pointer-events-none opacity-35",
      )}
    >
      {icon ?? children}
      {label ? (
        // Only the icon survives below 768px; the text stays in aria-label / title.
        <span className="wl-dock-label whitespace-nowrap">{label}</span>
      ) : null}
    </button>
  );
}

export default function ToolDock({
  mode,
  points,
  routing,
  shapeKind: shapeKindId,
  shapePoints,
  onAddRoute,
  onAddAnnotation,
  onStartShape,
  onFinishShape,
  onFinishRoute,
  onCancel,
}) {
  const { t } = useLang();
  const [menuOpen, setMenuOpen] = useState(false);
  const config = shapeKindId ? shapeKind(shapeKindId) : null;

  useEffect(() => {
    if (mode !== "idle") setMenuOpen(false);
  }, [mode]);

  const routeHint = routing
    ? t("正在規劃行車路線…")
    : points < 1
      ? t("點擊地圖設定起點")
      : points < 2
        ? t("點擊地圖加入途經點")
        : t("點擊地圖繼續加點，連按兩下完成");

  const shapeHint = config
    ? t(config.hints[Math.min(shapePoints, config.hints.length - 1)])
    : "";

  return (
    <div className="wl-export-hide wl-dock fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-[#1A1F1A]/10 bg-white/95 p-1.5 shadow-[0_20px_45px_-20px_rgba(26,31,26,0.45)] backdrop-blur-xl min-[1100px]:left-[340px] min-[1100px]:translate-x-0">
      {mode === "draw" ? (
        <>
          {routing ? (
            <Loader2 className="ml-2.5 h-3.5 w-3.5 animate-spin text-[#2F6B4F]" />
          ) : (
            <span className="ml-2.5 h-2 w-2 rounded-full bg-[#2F6B4F]" />
          )}
          <span className="px-2.5 text-[11.5px] text-[#1A1F1A]/70">{routeHint}</span>
          <DockBtn
            primary
            onClick={onFinishRoute}
            disabled={routing || points < 2}
            icon={<Check className="h-3.5 w-3.5" />}
            label={t("完成路線")}
          />
          <DockBtn
            onClick={onCancel}
            disabled={routing}
            icon={<X className="h-3.5 w-3.5" />}
            label={t("取消")}
          />
        </>
      ) : mode === "shape" ? (
        <>
          <span className="ml-2.5 h-2 w-2 rounded-full bg-[#2F6B4F]" />
          <span className="px-2.5 text-[11.5px] text-[#1A1F1A]/70">{shapeHint}</span>
          {shapeKindId === "polyline" && (
            <DockBtn
              primary
              onClick={onFinishShape}
              disabled={shapePoints < 2}
              icon={<Check className="h-3.5 w-3.5" />}
              label={t("完成圖形")}
            />
          )}
          <DockBtn
            onClick={onCancel}
            icon={<X className="h-3.5 w-3.5" />}
            label={t("取消")}
          />
        </>
      ) : mode === "diversion" ? (
        <>
          {routing ? (
            <Loader2 className="ml-2.5 h-3.5 w-3.5 animate-spin text-[#C1552A]" />
          ) : (
            <span className="ml-2.5 h-2 w-2 rounded-full bg-[#C1552A]" />
          )}
          <span className="px-2.5 text-[11.5px] text-[#1A1F1A]/70">
            {routing ? t("正在規劃替代路線…") : t("在地圖上點選工程位置")}
          </span>
          <DockBtn
            onClick={onCancel}
            disabled={routing}
            icon={<X className="h-3.5 w-3.5" />}
            label={t("取消")}
          />
        </>
      ) : mode === "annotate" ? (
        <>
          <span className="px-3 text-[12px] text-[#1A1F1A]/60">{t("點擊地圖放置文字")}</span>
          <DockBtn
            onClick={onCancel}
            icon={<X className="h-3.5 w-3.5" />}
            label={t("取消")}
          />
        </>
      ) : (
        <>
          <DockBtn
            onClick={onAddRoute}
            icon={<RouteIcon className="h-4 w-4" />}
            label={t("新增路線")}
          />
          <span className="h-4 w-px bg-[#1A1F1A]/10" />
          <div className="relative">
            <DockBtn
              onClick={() => setMenuOpen((open) => !open)}
              icon={<Shapes className="h-4 w-4" />}
              label={t("新增圖形")}
            />
            {menuOpen && (
              <ShapeMenu
                onPick={(kind) => {
                  setMenuOpen(false);
                  onStartShape(kind);
                }}
              />
            )}
          </div>
          <span className="h-4 w-px bg-[#1A1F1A]/10" />
          <DockBtn
            onClick={onAddAnnotation}
            icon={<Type className="h-4 w-4" />}
            label={t("新增文字")}
          />
        </>
      )}
    </div>
  );
}
