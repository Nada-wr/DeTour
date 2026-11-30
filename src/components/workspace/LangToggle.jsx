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
        "flex h-7 items-center gap-1 rounded-control border border-ink/15 bg-white/60 px-2.5 text-micro font-medium tracking-[0.06em] transition hover:border-brand/40",
        className,
      )}
    >
      <span className={cn("transition", lang === "zh" ? "text-brand" : "text-ink/75")}>
        繁
      </span>
      <span className="text-ink/75">/</span>
      <span className={cn("transition", lang === "en" ? "text-brand" : "text-ink/75")}>
        EN
      </span>
    </button>
  );
}
