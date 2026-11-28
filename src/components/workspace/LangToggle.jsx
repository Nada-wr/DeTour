import { cn } from "@/lib/utils";
import { useLang } from "@/lib/i18n";

export default function LangToggle({ className }) {
  const { lang, toggle } = useLang();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="繁體中文 / English"
      title="繁體中文 / English"
      className={cn(
        "flex h-7 items-center gap-1 rounded-full border border-[#1A1F1A]/15 bg-white/60 px-2.5 text-[10px] font-medium tracking-[0.06em] transition hover:border-[#2F6B4F]/40",
        className,
      )}
    >
      <span className={cn("transition", lang === "zh" ? "text-[#2F6B4F]" : "text-[#1A1F1A]/35")}>
        繁
      </span>
      <span className="text-[#1A1F1A]/20">/</span>
      <span className={cn("transition", lang === "en" ? "text-[#2F6B4F]" : "text-[#1A1F1A]/35")}>
        EN
      </span>
    </button>
  );
}
