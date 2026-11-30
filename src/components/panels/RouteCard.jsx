import { Construction, Eye, EyeOff, Navigation, Tag, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  formatDuration,
  ROUTE_ORIGINAL,
  routeDistanceKm,
  routeTypeOf,
} from "@/lib/mapModel";
import { IconBtn, OrderBtns } from "./Controls";
import RouteStyle from "./RouteStyle";
import { useLang } from "@/lib/i18n";

export default function RouteCard({ route, ws, first, last, index = 0 }) {
  const { t, lang } = useLang();
  const active = ws.selectedId === route.id;
  const picking = ws.draftId === route.id;
  const duration = formatDuration(route.duration, lang);
  const type = routeTypeOf(route, index);
  const isOriginal = type === ROUTE_ORIGINAL;
  const empty = !(route.points?.length > 1);
  const meta = picking
    ? t("點選途經點，連按兩下完成")
    : empty && !isOriginal
      ? t("尚未繪製替代路線")
      : `${routeDistanceKm(route).toFixed(1)} ${t("公里")}${
          duration ? ` · ${t("約")} ${duration}` : ""
        }`;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-card border transition-colors",
        active
          ? "border-brand/30 bg-brand/[0.055]"
          : "border-ink/10 bg-white hover:bg-ink/[0.02]",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-2 py-1.5">
        <OrderBtns
          upTitle={t("上移一層")}
          downTitle={t("下移一層")}
          disableUp={first}
          disableDown={last}
          onUp={() => ws.reorder("route", route.id, "up")}
          onDown={() => ws.reorder("route", route.id, "down")}
        />
        <button
          type="button"
          onClick={() => ws.setSelectedId(route.id)}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-control min-[1024px]:h-[18px] min-[1024px]:w-[18px]"
          aria-label={t("選取路線")}
        >
          <span
            className="h-[18px] w-[18px] rounded-control ring-1 ring-ink/10 min-[1024px]:h-full min-[1024px]:w-full"
            style={{ background: route.color }}
          />
        </button>
        <input
          value={route.name}
          onChange={(event) => ws.updateRoute(route.id, { name: event.target.value })}
          onFocus={() => ws.setSelectedId(route.id)}
          placeholder={t("未命名路線")}
          className="wl-card-main min-w-0 flex-1 basis-[12rem] truncate bg-transparent text-title font-semibold text-ink outline-none placeholder:text-ink/65 min-[1024px]:basis-0"
        />
        <span
          className={cn(
            "shrink-0 rounded-card px-1.5 py-[1px] text-micro font-semibold leading-[1.6] text-white",
            isOriginal ? "bg-brand-strong" : "bg-warn",
          )}
        >
          {t(isOriginal ? "原定路線" : "替代路線")}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-0.5 min-[1024px]:contents">
          <IconBtn
            title={route.visible ? t("隱藏路線") : t("顯示路線")}
            active={route.visible}
            onClick={() => ws.updateRoute(route.id, { visible: !route.visible })}
          >
            {route.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </IconBtn>
          <IconBtn
            title={route.showLabel ? t("隱藏標籤") : t("顯示標籤")}
            active={route.showLabel !== false}
            onClick={() => ws.updateRoute(route.id, { showLabel: route.showLabel === false })}
          >
            <Tag className="h-3.5 w-3.5" />
          </IconBtn>
          <IconBtn title={t("刪除路線")} onClick={() => ws.deleteItem(route.id)}>
            <Trash2 className="h-3.5 w-3.5" />
          </IconBtn>
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-2 pb-1.5">
        <span className="min-w-0 shrink truncate font-mono text-micro text-ink/75">{meta}</span>
        {!picking && (
          <button
            type="button"
            onClick={() => ws.replanRoute(route.id)}
            className="flex min-h-10 shrink-0 items-center gap-1 text-body text-brand transition hover:text-brand-strong min-[1024px]:min-h-0"
          >
            <Navigation className="h-3 w-3" />
            {t("重新選點")}
          </button>
        )}
      </div>

      {/* A diversion remembers which worksite it was routed around, so the
          marker can be re-picked or removed without redrawing the route. */}
      {!isOriginal && (
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-2 pb-1.5">
          <span className="flex min-w-0 items-center gap-1 truncate text-body text-warn">
            <Construction className="h-3 w-3 shrink-0" />
            <span className="truncate">{route.works ? t("工程位置") : t("尚未指定工程位置")}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2 text-body text-brand">
            <button
              type="button"
              onClick={() => ws.replanDetour(route.id)}
              className="flex min-h-10 items-center transition hover:text-brand-strong min-[1024px]:min-h-0"
            >
              {route.works ? t("重新選點") : t("選擇工程位置")}
            </button>
            {route.works && (
              <button
                type="button"
                onClick={() => ws.clearWorksPoint(route.id)}
                className="flex min-h-10 items-center text-ink/75 transition hover:text-ink/75 min-[1024px]:min-h-0"
              >
                {t("清除工程位置")}
              </button>
            )}
          </span>
        </div>
      )}

      {active && (
        <RouteStyle route={route} onUpdate={(patch) => ws.updateRoute(route.id, patch)} />
      )}
    </div>
  );
}