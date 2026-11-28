import { useMap } from "react-leaflet";
import { Compass, Minus, Plus, Redo2, Undo2 } from "lucide-react";
import { HK_CENTER } from "@/lib/mapModel";
import { useLang } from "@/lib/i18n";

const btn =
  "grid h-9 w-9 place-items-center text-[#1A1F1A]/60 transition hover:bg-[#1A1F1A]/[0.06] hover:text-[#1A1F1A] disabled:pointer-events-none disabled:opacity-25";

export default function MapControls({ canUndo, canRedo, onUndo, onRedo }) {
  const { t } = useLang();
  const map = useMap();
  return (
    <div className="absolute bottom-20 right-3 z-[800] flex flex-col overflow-hidden rounded-full border border-[#1A1F1A]/10 bg-white/95 shadow-[0_16px_36px_-18px_rgba(26,31,26,0.45)] backdrop-blur-xl min-[1100px]:bottom-4 min-[1100px]:right-[380px]">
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
      <span className="mx-auto h-px w-5 bg-[#1A1F1A]/10" />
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
      <span className="mx-auto h-px w-5 bg-[#1A1F1A]/10" />
      <button type="button" className={btn} onClick={() => map.zoomIn()} aria-label={t("放大")}>
        <Plus className="h-4 w-4" />
      </button>
      <span className="mx-auto h-px w-5 bg-[#1A1F1A]/10" />
      <button type="button" className={btn} onClick={() => map.zoomOut()} aria-label={t("縮小")}>
        <Minus className="h-4 w-4" />
      </button>
      <span className="mx-auto h-px w-5 bg-[#1A1F1A]/10" />
      <button
        type="button"
        className={btn}
        onClick={() => map.setView(HK_CENTER, 12)}
        aria-label={t("回到全港視圖")}
      >
        <Compass className="h-4 w-4" />
      </button>
    </div>
  );
}