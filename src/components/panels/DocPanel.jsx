import { useRef } from "react";
import { toast } from "sonner";
import { Download, FileJson, Plus, Trash2, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { lineLengthKm } from "@/lib/mapModel";
import BrandMark from "@/components/workspace/BrandMark";
import LangToggle from "@/components/workspace/LangToggle";
import { useLang } from "@/lib/i18n";

function DocRow({ item, active, onSelect, onDelete }) {
  const { t } = useLang();
  const km = item.routes.reduce((sum, route) => sum + lineLengthKm(route.points), 0);
  return (
    <div
      className={cn(
        "group flex cursor-pointer items-center gap-2.5 rounded-card px-2.5 py-2 transition-colors",
        active ? "bg-brand/[0.08]" : "hover:bg-ink/[0.04]",
      )}
      onClick={onSelect}
    >
      <span
        className={cn(
          "h-2 w-2 shrink-0 rounded-control",
          active ? "bg-brand" : "bg-ink/20",
        )}
      />
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "truncate text-body leading-tight",
            active ? "font-medium text-ink" : "text-ink/75",
          )}
        >
          {item.name || t("未命名地圖")}
        </div>
        <div className="mt-1 font-mono text-micro text-ink/75">
          {t("{n} 條路線", { n: item.routes.length })} · {km.toFixed(1)} km
        </div>
      </div>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onDelete();
        }}
        className="grid h-11 w-11 shrink-0 place-items-center text-ink/75 transition hover:text-danger min-[1024px]:h-6 min-[1024px]:w-6 min-[1024px]:opacity-0 min-[1024px]:group-hover:opacity-100"
        aria-label={t("刪除地圖")}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export default function DocPanel({ ws, onClose }) {
  const { t } = useLang();
  const fileRef = useRef(null);
  const snapshotRef = useRef(null);
  const { doc, docs, activeId, totalKm } = ws;
  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const created = await ws.importFile(file);
      toast.success(t("已匯入「{name}」", { name: created.name }));
    } catch (error) {
      toast.error(error?.message || t("匯入失敗，請確認檔案格式"));
    }
  };

  const handleExport = (format) => {
    if (!doc.routes.length && !doc.annotations.length) {
      toast.error(t("目前地圖沒有內容可匯出"));
      return;
    }
    ws.exportDoc(format);
    toast.success(t("已匯出 {format} 檔案", { format: format === "kml" ? "KML" : "GeoJSON" }));
  };

  const handleSnapshotFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const created = await ws.importSnapshot(file);
      toast.success(t("已匯入「{name}」", { name: created.name }));
    } catch (error) {
      toast.error(t("匯入失敗，請確認檔案格式"));
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pt-5">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-7 w-7 text-brand" />
          <div>
            <div className="font-display text-page leading-none tracking-wide text-ink">
              {t("替代路線繪製工具")}
            </div>
            <div className="mt-1.5 text-body leading-snug tracking-[0.04em] text-ink/75">
              {t("因應道路工程而改道的實用替代路線繪製小工具")}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <LangToggle className="h-10 min-[1024px]:h-7" />
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="grid h-11 w-11 place-items-center rounded-control border border-ink/10 text-ink/75 transition hover:bg-ink/[0.05] min-[1024px]:h-7 min-[1024px]:w-7"
              aria-label={t("關閉")}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="px-5 pt-6">
        <div className="text-title font-semibold text-ink">{t("目前方案")}</div>
        <input
          value={doc.name}
          onChange={(event) => ws.renameDoc(event.target.value)}
          placeholder={t("未命名地圖")}
          className="mt-1.5 w-full bg-transparent font-display text-page leading-snug text-ink outline-none placeholder:text-ink/65"
        />
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-micro text-ink/75">
          <span>{t("{n} 條路線", { n: doc.routes.length })}</span>
          <span className="text-ink/75">·</span>
          <span>{t("{n} 個註解", { n: doc.annotations.length })}</span>
          <span className="text-ink/75">·</span>
          <span>{totalKm.toFixed(1)} km</span>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between px-5">
        <span className="text-title font-semibold text-ink">{t("我的地圖")}</span>
        <button
          type="button"
          onClick={ws.createDoc}
          className="flex min-h-11 items-center gap-1 text-body font-medium text-brand transition hover:opacity-70 min-[1024px]:min-h-0"
        >
          <Plus className="h-3.5 w-3.5" />
          {t("新增")}
        </button>
      </div>

      <div className="wl-scroll mt-2 flex-1 space-y-0.5 overflow-y-auto px-3">
        {docs.map((item) => (
          <DocRow
            key={item.id}
            item={item}
            active={item.id === activeId}
            onSelect={() => ws.selectDoc(item.id)}
            onDelete={() => ws.deleteDoc(item.id)}
          />
        ))}
      </div>

      <div className="border-t border-ink/10 px-4 pb-4 pt-3.5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="col-span-2 flex h-11 items-center justify-center gap-1.5 rounded-card border border-ink/15 text-body text-ink/75 transition hover:bg-ink/[0.04] min-[1024px]:h-9"
          >
            <Upload className="h-3.5 w-3.5" />
            {t("匯入 KML / GeoJSON")}
          </button>
          <button
            type="button"
            onClick={() => handleExport("geojson")}
            className="flex h-11 items-center justify-center gap-1.5 rounded-card bg-ink/[0.05] text-body text-ink/75 transition hover:bg-ink/[0.09] hover:text-ink min-[1024px]:h-9"
          >
            <Download className="h-3.5 w-3.5" />
            GeoJSON
          </button>
          <button
            type="button"
            onClick={() => handleExport("kml")}
            className="flex h-11 items-center justify-center gap-1.5 rounded-card bg-ink/[0.05] text-body text-ink/75 transition hover:bg-ink/[0.09] hover:text-ink min-[1024px]:h-9"
          >
            <Download className="h-3.5 w-3.5" />
            KML
          </button>
          <button
            type="button"
            onClick={ws.exportSnapshot}
            className="flex h-11 items-center justify-center gap-1.5 rounded-card border border-ink/15 text-body text-ink/75 transition hover:bg-ink/[0.04] min-[1024px]:h-9"
          >
            <FileJson className="h-3.5 w-3.5" />
            {t("匯出快照")}
          </button>
          <button
            type="button"
            onClick={() => snapshotRef.current?.click()}
            className="flex h-11 items-center justify-center gap-1.5 rounded-card border border-ink/15 text-body text-ink/75 transition hover:bg-ink/[0.04] min-[1024px]:h-9"
          >
            <Upload className="h-3.5 w-3.5" />
            {t("匯入快照")}
          </button>
        </div>
        <input
          ref={snapshotRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleSnapshotFile}
        />
        <input
          ref={fileRef}
          type="file"
          accept=".kml,.geojson,.json"
          className="hidden"
          onChange={handleFile}
        />
      </div>
    </div>
  );
}