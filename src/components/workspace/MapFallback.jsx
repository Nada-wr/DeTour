import { useLang } from "@/lib/i18n";

export default function MapFallback() {
  const { t } = useLang();
  return (
    <div className="flex h-full w-full items-center justify-center bg-canvas">
      <div className="flex flex-col items-center gap-4">
        <span className="h-7 w-7 animate-spin rounded-control border-[1.5px] border-brand-strong/20 border-t-brand-strong" />
        <span className="font-display text-micro uppercase tracking-[0.3em] text-ink">
          {t("載入地圖")}
        </span>
      </div>
    </div>
  );
}