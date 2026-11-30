import { Eye, EyeOff, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { IconBtn, OrderBtns } from "./Controls";
import AnnotationStyle from "./AnnotationStyle";
import { useLang } from "@/lib/i18n";

export default function AnnotationCard({ note, ws, first, last }) {
  const { t } = useLang();
  const active = ws.selectedId === note.id;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-card border transition-colors",
        active
          ? "border-brand/30 bg-brand/[0.055]"
          : "border-ink/10 bg-white hover:bg-ink/[0.02]",
      )}
    >
      <div className="flex flex-wrap items-start gap-x-1.5 gap-y-1 px-2 py-1.5">
        <span className="mt-[3px]">
          <OrderBtns
            upTitle={t("上移一層")}
            downTitle={t("下移一層")}
            disableUp={first}
            disableDown={last}
            onUp={() => ws.reorder("annotation", note.id, "up")}
            onDown={() => ws.reorder("annotation", note.id, "down")}
          />
        </span>
        <button
          type="button"
          onClick={() => ws.setSelectedId(note.id)}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-control min-[1024px]:mt-[5px] min-[1024px]:h-3.5 min-[1024px]:w-3.5"
          aria-label={t("選取註解")}
        >
          <span
            className="h-3.5 w-3.5 rounded-control ring-1 ring-ink/10 min-[1024px]:h-full min-[1024px]:w-full"
            style={{ background: note.color }}
          />
        </button>
        <button
          type="button"
          onClick={() => ws.setSelectedId(note.id)}
          className="wl-card-main min-h-10 min-w-0 flex-1 basis-[11rem] text-left min-[1024px]:min-h-0 min-[1024px]:basis-0"
        >
          <div className="wl-card-note-text truncate text-body text-ink">
            {note.text?.trim() ? note.text : t("（空白註解）")}
          </div>
          <div className="mt-0.5 font-mono text-micro text-ink/75">
            {note.lat.toFixed(4)}, {note.lng.toFixed(4)}
          </div>
        </button>
        <span className="ml-auto flex shrink-0 items-center gap-0.5 min-[1024px]:contents">
          <IconBtn
            title={note.visible === false ? t("顯示註解") : t("隱藏註解")}
            active={note.visible !== false}
            onClick={() => ws.updateAnnotation(note.id, { visible: note.visible === false })}
          >
            {note.visible === false ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
          </IconBtn>
          <IconBtn title={t("刪除註解")} onClick={() => ws.deleteItem(note.id)}>
            <Trash2 className="h-3.5 w-3.5" />
          </IconBtn>
        </span>
      </div>
      {active && (
        <AnnotationStyle note={note} onUpdate={(patch) => ws.updateAnnotation(note.id, patch)} />
      )}
    </div>
  );
}