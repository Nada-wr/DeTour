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
        "overflow-hidden rounded-2xl border transition-colors",
        active
          ? "border-[#2F6B4F]/30 bg-[#2F6B4F]/[0.055]"
          : "border-[#1A1F1A]/10 bg-white hover:bg-[#1A1F1A]/[0.02]",
      )}
    >
      <div className="flex items-center gap-2 py-2 pl-1.5 pr-1.5">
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
          className="h-[18px] w-[18px] shrink-0 rounded-full ring-1 ring-[#1A1F1A]/10"
          style={{ background: route.color }}
          aria-label={t("選取路線")}
        />
        <input
          value={route.name}
          onChange={(event) => ws.updateRoute(route.id, { name: event.target.value })}
          onFocus={() => ws.setSelectedId(route.id)}
          placeholder={t("未命名路線")}
          className="min-w-0 flex-1 truncate bg-transparent text-[13px] text-[#1A1F1A] outline-none placeholder:text-[#1A1F1A]/25"
        />
        <span
          className={cn(
            "shrink-0 rounded-md px-1.5 py-[1px] text-[10px] font-semibold leading-[1.6] text-white",
            isOriginal ? "bg-[#2F6E4F]" : "bg-[#C1552A]",
          )}
        >
          {t(isOriginal ? "原定路線" : "替代路線")}
        </span>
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
      </div>

      <div className="flex items-center justify-between gap-2 px-3 pb-2">
        <span className="truncate font-mono text-[10.5px] text-[#1A1F1A]/55">{meta}</span>
        {!picking && (
          <button
            type="button"
            onClick={() => ws.replanRoute(route.id)}
            className="flex shrink-0 items-center gap-1 text-[10.5px] text-[#2F6B4F] transition hover:text-[#285c43]"
          >
            <Navigation className="h-3 w-3" />
            {t("重新選點")}
          </button>
        )}
      </div>

      {/* A diversion remembers which worksite it was routed around, so the
          marker can be re-picked or removed without redrawing the route. */}
      {!isOriginal && (
        <div className="flex items-center justify-between gap-2 px-3 pb-2">
          <span className="flex min-w-0 items-center gap-1 truncate text-[10.5px] text-[#C1552A]">
            <Construction className="h-3 w-3 shrink-0" />
            <span className="truncate">{route.works ? t("工程位置") : t("尚未指定工程位置")}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2 text-[10.5px] text-[#2F6B4F]">
            <button
              type="button"
              onClick={() => ws.replanDetour(route.id)}
              className="transition hover:text-[#285c43]"
            >
              {route.works ? t("重新選點") : t("選擇工程位置")}
            </button>
            {route.works && (
              <button
                type="button"
                onClick={() => ws.clearWorksPoint(route.id)}
                className="text-[#1A1F1A]/45 transition hover:text-[#1A1F1A]/70"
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