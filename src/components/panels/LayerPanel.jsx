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
      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1.5 px-2.5 pb-2.5 pt-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-page leading-none text-ink">
            {t("路線與註解")}
          </h2>
          <p className="mt-1.5 text-body leading-relaxed text-ink/75">
            {t("點選項目即可調整顏色與樣式")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => ws.setAllLabels(!labelsShown)}
            title={labelsShown ? t("隱藏所有標籤") : t("顯示所有標籤")}
            className={
              labelsShown
                ? "flex h-10 min-[1024px]:h-7 shrink-0 items-center gap-1 rounded-control border border-brand/40 bg-brand/[0.08] px-2 text-body text-brand transition"
                : "flex h-10 min-[1024px]:h-7 shrink-0 items-center gap-1 rounded-control border border-ink/15 px-2 text-body text-ink/75 transition hover:border-brand/40 hover:text-brand"
            }
          >
            <Tag className="h-3 w-3" />
            {t("標籤")}
          </button>
          <button
            type="button"
            onClick={ws.addRoute}
            className="flex h-10 min-[1024px]:h-7 shrink-0 items-center gap-1 rounded-control border border-ink/15 px-2 text-body text-ink/75 transition hover:border-brand/40 hover:text-brand"
          >
            <Plus className="h-3 w-3" />
            {t("路線")}
          </button>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="grid h-10 w-10 min-[1024px]:h-7 min-[1024px]:w-7 shrink-0 place-items-center rounded-control border border-ink/10 text-ink/75 transition hover:bg-ink/[0.05]"
              aria-label={t("關閉")}
            >
              ✕
            </button>
          ) : null}
        </div>
      </div>

      <div className="wl-scroll flex-1 space-y-3.5 overflow-y-auto px-2.5 pb-5">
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
              <p className="rounded-card border border-dashed border-ink/15 px-3 py-5 text-center text-body leading-relaxed text-ink/75">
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
              <p className="rounded-card border border-dashed border-ink/15 px-3 py-5 text-center text-body leading-relaxed text-ink/75">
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
              <p className="rounded-card border border-dashed border-ink/15 px-3 py-5 text-center text-body leading-relaxed text-ink/75">
                {t("尚未有註解")}
                <br />
                {t("按下方「新增文字」放置")}
              </p>
            )}
          </div>
        </section>

        <p className="px-2 text-body leading-relaxed text-ink/75">
          {t("行車路線由 OpenStreetMap 路網即時計算")}
        </p>
      </div>
    </div>
  );
}