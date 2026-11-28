import { useRef, useState } from "react";
import { toast } from "sonner";
import { Download, FileJson, Image as ImageIcon, Plus, Trash2, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { lineLengthKm } from "@/lib/mapModel";
import { downloadMapPdf, downloadMapPng } from "@/lib/mapExport";
import BrandMark from "@/components/workspace/BrandMark";
import LangToggle from "@/components/workspace/LangToggle";
import { useLang } from "@/lib/i18n";

function DocRow({ item, active, onSelect, onDelete }) {
  const { t } = useLang();
  const km = item.routes.reduce((sum, route) => sum + lineLengthKm(route.points), 0);
  return (
    <div
      className={cn(
        "group flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors",
        active ? "bg-[#2F6B4F]/[0.08]" : "hover:bg-[#1A1F1A]/[0.04]",
      )}
      onClick={onSelect}
    >
      <span
        className={cn(
          "h-2 w-2 shrink-0 rounded-full",
          active ? "bg-[#2F6B4F]" : "bg-[#1A1F1A]/20",
        )}
      />
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "truncate text-[12.5px] leading-tight",
            active ? "font-medium text-[#1A1F1A]" : "text-[#1A1F1A]/70",
          )}
        >
          {item.name || t("未命名地圖")}
        </div>
        <div className="mt-1 font-mono text-[10px] text-[#1A1F1A]/35">
          {t("{n} 條路線", { n: item.routes.length })} · {km.toFixed(1)} km
        </div>
      </div>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onDelete();
        }}
        className="shrink-0 text-[#1A1F1A]/20 opacity-0 transition hover:text-[#B23A48] group-hover:opacity-100"
        aria-label={t("刪除地圖")}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export default function DocPanel({ ws, onClose, mapRef }) {
  const { t, lang } = useLang();
  const fileRef = useRef(null);
  const snapshotRef = useRef(null);
  const [mapBusy, setMapBusy] = useState(null);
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

  const handleMapDownload = async (format) => {
    const map = mapRef?.current;
    if (!map) {
      toast.error(t("地圖尚未載入完成"));
      return;
    }
    setMapBusy(format);
    try {
      if (format === "png") {
        await downloadMapPng({ map, doc, lang });
        toast.success(t("已下載目前地圖範圍 PNG"));
      } else {
        await downloadMapPdf({ map, doc, lang });
        toast.success(t("已下載目前地圖範圍 PDF"));
      }
    } catch (error) {
      toast.error(t("下載失敗，請稍後再試"));
    } finally {
      setMapBusy(null);
    }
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
          <BrandMark className="h-7 w-7 text-[#2F6B4F]" />
          <div>
            <div className="font-display text-[18px] leading-none tracking-wide text-[#1A1F1A]">
              {t("替代路線繪製工具")}
            </div>
            <div className="mt-1.5 text-[10px] leading-snug tracking-[0.04em] text-[#1A1F1A]/40">
              {t("因應道路工程而改道的實用替代路線繪製小工具")}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <LangToggle />
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="grid h-7 w-7 place-items-center rounded-full border border-[#1A1F1A]/10 text-[#1A1F1A]/45 transition hover:bg-[#1A1F1A]/[0.05]"
              aria-label={t("關閉")}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="px-5 pt-6">
        <div className="text-[11px] text-[#1A1F1A]/55">{t("目前方案")}</div>
        <input
          value={doc.name}
          onChange={(event) => ws.renameDoc(event.target.value)}
          placeholder={t("未命名地圖")}
          className="mt-1.5 w-full bg-transparent font-display text-[20px] leading-snug text-[#1A1F1A] outline-none placeholder:text-[#1A1F1A]/25"
        />
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10.5px] text-[#1A1F1A]/55">
          <span>{t("{n} 條路線", { n: doc.routes.length })}</span>
          <span className="text-[#1A1F1A]/20">·</span>
          <span>{t("{n} 個註解", { n: doc.annotations.length })}</span>
          <span className="text-[#1A1F1A]/20">·</span>
          <span>{totalKm.toFixed(1)} km</span>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between px-5">
        <span className="text-[11px] text-[#1A1F1A]/55">{t("我的地圖")}</span>
        <button
          type="button"
          onClick={ws.createDoc}
          className="flex items-center gap-1 text-[11.5px] font-medium text-[#2F6B4F] transition hover:opacity-70"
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

      <div className="border-t border-[#1A1F1A]/10 px-4 pb-4 pt-3.5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="col-span-2 flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#1A1F1A]/15 text-[12px] text-[#1A1F1A]/70 transition hover:bg-[#1A1F1A]/[0.04]"
          >
            <Upload className="h-3.5 w-3.5" />
            {t("匯入 KML / GeoJSON")}
          </button>
          <button
            type="button"
            onClick={() => handleExport("geojson")}
            className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#1A1F1A]/[0.05] text-[11.5px] text-[#1A1F1A]/70 transition hover:bg-[#1A1F1A]/[0.09] hover:text-[#1A1F1A]"
          >
            <Download className="h-3.5 w-3.5" />
            GeoJSON
          </button>
          <button
            type="button"
            onClick={() => handleExport("kml")}
            className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#1A1F1A]/[0.05] text-[11.5px] text-[#1A1F1A]/70 transition hover:bg-[#1A1F1A]/[0.09] hover:text-[#1A1F1A]"
          >
            <Download className="h-3.5 w-3.5" />
            KML
          </button>
          <button
            type="button"
            onClick={() => handleMapDownload("png")}
            disabled={mapBusy !== null}
            className="col-span-2 flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#2F6B4F]/[0.08] text-[11.5px] font-medium text-[#2F6B4F] transition hover:bg-[#2F6B4F]/[0.14] disabled:opacity-50"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            {mapBusy === "png" ? t("正在產生…") : t("下載地圖範圍 PNG")}
          </button>
          <button
            type="button"
            onClick={() => handleMapDownload("pdf")}
            disabled={mapBusy !== null}
            className="col-span-2 flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#2F6B4F]/[0.08] text-[11.5px] font-medium text-[#2F6B4F] transition hover:bg-[#2F6B4F]/[0.14] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {mapBusy === "pdf" ? t("正在產生…") : t("下載地圖範圍 PDF")}
          </button>
          <button
            type="button"
            onClick={ws.exportSnapshot}
            className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#1A1F1A]/15 text-[11px] text-[#1A1F1A]/70 transition hover:bg-[#1A1F1A]/[0.04]"
          >
            <FileJson className="h-3.5 w-3.5" />
            {t("匯出快照")}
          </button>
          <button
            type="button"
            onClick={() => snapshotRef.current?.click()}
            className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#1A1F1A]/15 text-[11px] text-[#1A1F1A]/70 transition hover:bg-[#1A1F1A]/[0.04]"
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
        <p className="mt-3 text-[10px] leading-relaxed text-[#1A1F1A]/30">
          {t("自動儲存於此裝置 · 底圖資料 © 地政總署 GeoInfo Map")}
        </p>
      </div>
    </div>
  );
}