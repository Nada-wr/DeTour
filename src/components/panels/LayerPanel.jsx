import { Plus, Tag } from "lucide-react";
import { SectionLabel } from "./Controls";
import RouteCard from "./RouteCard";
import ShapeCard from "./ShapeCard";
import AnnotationCard from "./AnnotationCard";
import { useLang } from "@/lib/i18n";

export default function LayerPanel({ ws, onClose }) {
  const { t } = useLang();
  const { doc } = ws;
  const shapes = doc.shapes ?? [];
  const labelItems = [...doc.routes, ...shapes];
  const labelsShown = labelItems.length > 0 && labelItems.every((item) =>
    item.label ? item.label.show !== false : item.showLabel !== false,
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between px-5 pb-4 pt-5">
        <div>
          <h2 className="font-display text-[17px] leading-none text-[#1A1F1A]">
            {t("路線與註解")}
          </h2>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#1A1F1A]/55">
            {t("點選項目即可調整顏色與樣式")}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => ws.setAllLabels(!labelsShown)}
            title={labelsShown ? t("隱藏所有標籤") : t("顯示所有標籤")}
            className={
              labelsShown
                ? "flex h-7 items-center gap-1 rounded-full border border-[#2F6B4F]/40 bg-[#2F6B4F]/[0.08] px-2.5 text-[11px] text-[#2F6B4F] transition"
                : "flex h-7 items-center gap-1 rounded-full border border-[#1A1F1A]/15 px-2.5 text-[11px] text-[#1A1F1A]/70 transition hover:border-[#2F6B4F]/40 hover:text-[#2F6B4F]"
            }
          >
            <Tag className="h-3 w-3" />
            {t("標籤")}
          </button>
          <button
            type="button"
            onClick={ws.addRoute}
            className="flex h-7 items-center gap-1 rounded-full border border-[#1A1F1A]/15 px-2.5 text-[11px] text-[#1A1F1A]/70 transition hover:border-[#2F6B4F]/40 hover:text-[#2F6B4F]"
          >
            <Plus className="h-3 w-3" />
            {t("路線")}
          </button>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="grid h-7 w-7 place-items-center rounded-full border border-[#1A1F1A]/10 text-[#1A1F1A]/45 transition hover:bg-[#1A1F1A]/[0.05]"
              aria-label={t("關閉")}
            >
              ✕
            </button>
          ) : null}
        </div>
      </div>

      <div className="wl-scroll flex-1 space-y-5 overflow-y-auto px-3 pb-6">
        <section>
          <SectionLabel>{t("路線 · {n}", { n: doc.routes.length })}</SectionLabel>
          <div className="space-y-1.5">
            {doc.routes.length ? (
              doc.routes.map((route, index) => (
                <RouteCard
                  key={route.id}
                  route={route}
                  ws={ws}
                  index={index}
                  first={index === 0}
                  last={index === doc.routes.length - 1}
                />
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-[#1A1F1A]/15 px-3 py-5 text-center text-[11.5px] leading-relaxed text-[#1A1F1A]/35">
                {t("尚未有路線")}
                <br />
                {t("按下方「新增路線」，在地圖點選起點與終點")}
              </p>
            )}
          </div>
        </section>

        <section>
          <SectionLabel>{t("圖形 · {n}", { n: shapes.length })}</SectionLabel>
          <div className="space-y-1.5">
            {shapes.length ? (
              shapes.map((shape, index) => (
                <ShapeCard
                  key={shape.id}
                  shape={shape}
                  ws={ws}
                  first={index === 0}
                  last={index === shapes.length - 1}
                />
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-[#1A1F1A]/15 px-3 py-5 text-center text-[11.5px] leading-relaxed text-[#1A1F1A]/35">
                {t("尚未有圖形")}
                <br />
                {t("按下方「新增圖形」加入圓形、箭頭等")}
              </p>
            )}
          </div>
        </section>

        <section>
          <SectionLabel>{t("文字註解 · {n}", { n: doc.annotations.length })}</SectionLabel>
          <div className="space-y-1.5">
            {doc.annotations.length ? (
              doc.annotations.map((note, index) => (
                <AnnotationCard
                  key={note.id}
                  note={note}
                  ws={ws}
                  first={index === 0}
                  last={index === doc.annotations.length - 1}
                />
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-[#1A1F1A]/15 px-3 py-5 text-center text-[11.5px] leading-relaxed text-[#1A1F1A]/35">
                {t("尚未有註解")}
                <br />
                {t("按下方「新增文字」放置")}
              </p>
            )}
          </div>
        </section>

        <p className="px-2 text-[10px] leading-relaxed text-[#1A1F1A]/45">
          {t("行車路線由 OpenStreetMap 路網即時計算")}
        </p>
      </div>
    </div>
  );
}