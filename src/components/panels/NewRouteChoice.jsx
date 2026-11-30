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
      <div className="wl-rise w-full max-w-[380px] overflow-hidden rounded-card border border-ink/10 bg-surface shadow-[0_30px_80px_-30px_rgba(26,31,26,0.55)]">
        <div className="flex items-center justify-between gap-2 border-b border-ink/8 px-4 py-3">
          <span className="font-display text-body tracking-wide text-ink">
            {t("新增路線類型")}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("取消")}
            className="grid h-11 w-11 place-items-center rounded-control text-ink/75 transition hover:bg-ink/[0.06] hover:text-ink min-[1024px]:h-7 min-[1024px]:w-7"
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
              className="flex w-full items-start gap-3 rounded-card border border-ink/10 bg-white px-3 py-2.5 text-left transition hover:border-brand/35 hover:bg-brand/[0.05] active:scale-[0.995]"
            >
              <span className="mt-[1px] grid h-7 w-7 shrink-0 place-items-center rounded-card bg-brand/10 text-brand">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-body font-semibold text-ink">{title}</span>
                <span className="mt-[2px] block text-body leading-relaxed text-ink/75">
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
