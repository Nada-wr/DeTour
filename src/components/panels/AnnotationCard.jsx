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
        "overflow-hidden rounded-2xl border transition-colors",
        active
          ? "border-[#2F6B4F]/30 bg-[#2F6B4F]/[0.055]"
          : "border-[#1A1F1A]/10 bg-white hover:bg-[#1A1F1A]/[0.02]",
      )}
    >
      <div className="flex items-start gap-2 py-2 pl-1.5 pr-1.5">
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
          className="mt-[5px] h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-[#1A1F1A]/10"
          style={{ background: note.color }}
          aria-label={t("選取註解")}
        />
        <button
          type="button"
          onClick={() => ws.setSelectedId(note.id)}
          className="min-w-0 flex-1 text-left"
        >
          <div className="truncate text-[13px] text-[#1A1F1A]">
            {note.text?.trim() ? note.text : t("（空白註解）")}
          </div>
          <div className="mt-0.5 font-mono text-[9.5px] text-[#1A1F1A]/35">
            {note.lat.toFixed(4)}, {note.lng.toFixed(4)}
          </div>
        </button>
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
      </div>
      {active && (
        <AnnotationStyle note={note} onUpdate={(patch) => ws.updateAnnotation(note.id, patch)} />
      )}
    </div>
  );
}