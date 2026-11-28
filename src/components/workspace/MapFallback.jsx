import { useLang } from "@/lib/i18n";

export default function MapFallback() {
  const { t } = useLang();
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#E7E1D4]">
      <div className="flex flex-col items-center gap-4">
        <span className="h-7 w-7 animate-spin rounded-full border-[1.5px] border-[#2F5C45]/20 border-t-[#2F5C45]" />
        <span className="font-display text-[11px] uppercase tracking-[0.3em] text-[#4A5047]">
          {t("載入地圖")}
        </span>
      </div>
    </div>
  );
}