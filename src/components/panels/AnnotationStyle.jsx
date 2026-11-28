import { Field, RangeRow, Swatches, ToggleRow } from "./Controls";
import { useLang } from "@/lib/i18n";

export default function AnnotationStyle({ note, onUpdate }) {
  const { t } = useLang();
  return (
    <div className="space-y-3.5 border-t border-[#1A1F1A]/10 px-3 pb-3.5 pt-3">
      <textarea
        autoFocus
        value={note.text}
        onChange={(event) => onUpdate({ text: event.target.value })}
        rows={2}
        placeholder={t("輸入註解文字")}
        className="w-full resize-none rounded-lg border border-[#1A1F1A]/15 bg-white px-2.5 py-2 text-[12.5px] leading-relaxed text-[#1A1F1A] outline-none transition placeholder:text-[#1A1F1A]/25 focus:border-[#2F6B4F]/50"
      />
      <Field label={t("顏色")}>
        <Swatches value={note.color} onChange={(color) => onUpdate({ color })} />
      </Field>
      <RangeRow
        label={t("字體大小")}
        value={note.fontSize}
        min={8}
        max={48}
        step={1}
        suffix=" px"
        onChange={(fontSize) => onUpdate({ fontSize })}
      />
      <RangeRow
        label={t("文字方向")}
        value={note.rotation}
        min={-180}
        max={180}
        step={5}
        suffix="°"
        onChange={(rotation) => onUpdate({ rotation })}
      />
      <ToggleRow
        label={t("隨縮放調整大小")}
        hint={t("放大時文字同步放大，維持可讀性")}
        checked={note.autoScale}
        onChange={(autoScale) => onUpdate({ autoScale })}
      />
    </div>
  );
}