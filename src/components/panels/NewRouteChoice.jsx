import { useEffect } from "react";
import { Construction, PencilRuler, X } from "lucide-react";
import { useLang } from "@/lib/i18n";

/**
 * A sheet keeps exactly one 原定路線; every route added after it is a 替代路線.
 * Adding one therefore asks whether the user wants to pick the stops by hand or
 * let the app route a diversion around a worksite tapped on the original.
 */
export default function NewRouteChoice({ open, onManual, onAuto, onClose }) {
  const { t } = useLang();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const options = [
    {
      icon: PencilRuler,
      title: t("手動新增"),
      hint: t("手動新增：自行在地圖點選途經點"),
      onClick: onManual,
    },
    {
      icon: Construction,
      title: t("自動新增"),
      hint: t("自動新增：在原定路線點選工程位置，自動繞行"),
      onClick: onAuto,
    },
  ];

  return (
    <div
      className="wl-export-hide fixed inset-0 z-[1200] flex items-center justify-center bg-[#12140F]/35 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t("新增路線類型")}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="wl-rise w-full max-w-[380px] overflow-hidden rounded-2xl border border-[#1A1F1A]/10 bg-[#FCFBF7] shadow-[0_30px_80px_-30px_rgba(26,31,26,0.55)]">
        <div className="flex items-center justify-between gap-2 border-b border-[#1A1F1A]/8 px-4 py-3">
          <span className="font-display text-[13.5px] tracking-wide text-[#1A1F1A]">
            {t("新增路線類型")}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("取消")}
            className="grid h-7 w-7 place-items-center rounded-full text-[#1A1F1A]/45 transition hover:bg-[#1A1F1A]/[0.06] hover:text-[#1A1F1A]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-2 p-3">
          {options.map(({ icon: Icon, title, hint, onClick }) => (
            <button
              key={title}
              type="button"
              onClick={onClick}
              className="flex w-full items-start gap-3 rounded-xl border border-[#1A1F1A]/10 bg-white px-3 py-2.5 text-left transition hover:border-[#2F6B4F]/35 hover:bg-[#2F6B4F]/[0.05] active:scale-[0.995]"
            >
              <span className="mt-[1px] grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F]">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold text-[#1A1F1A]">{title}</span>
                <span className="mt-[2px] block text-[11px] leading-relaxed text-[#1A1F1A]/55">
                  {hint}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
