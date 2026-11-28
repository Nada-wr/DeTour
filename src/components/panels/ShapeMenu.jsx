import { ArrowUpRight, Circle, MapPin, Minus, Square, Waypoints, X } from "lucide-react";
import { SHAPE_KINDS } from "@/lib/mapModel";
import { useLang } from "@/lib/i18n";

const ICONS = {
  circle: Circle,
  rect: Square,
  point: MapPin,
  arrow: ArrowUpRight,
  line: Minus,
  cross: X,
  polyline: Waypoints,
};

export default function ShapeMenu({ onPick }) {
  const { t } = useLang();
  return (
    <div className="absolute bottom-[54px] left-0 w-[252px] rounded-2xl border border-[#1A1F1A]/10 bg-white/[0.98] p-2 shadow-[0_22px_48px_-22px_rgba(26,31,26,0.5)] backdrop-blur-xl">
      <div className="px-2 pb-1.5 pt-1 text-[10.5px] font-medium text-[#1A1F1A]/55">{t("選擇圖形")}</div>
      <div className="grid grid-cols-3 gap-1">
        {SHAPE_KINDS.map((kind) => {
          const Icon = ICONS[kind.id] || Circle;
          return (
            <button
              key={kind.id}
              type="button"
              onClick={() => onPick(kind.id)}
              className="flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] text-[#1A1F1A]/75 transition hover:bg-[#2F6B4F]/[0.08] hover:text-[#2F6B4F]"
            >
              <Icon className="h-4 w-4" />
              {t(kind.label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}