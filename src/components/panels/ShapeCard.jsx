import { Eye, EyeOff, Tag, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { shapeKind, shapeSize, SHAPE_SIZE_MAX, SHAPE_SIZE_MIN } from "@/lib/mapModel";
import { Field, IconBtn, OrderBtns, RangeRow, Swatches, ToggleRow } from "./Controls";
import { useLang } from "@/lib/i18n";

export default function ShapeCard({ shape, ws, first, last }) {
  const { t } = useLang();
  const active = ws.selectedId === shape.id;
  const kind = shapeKind(shape.kind);
  const label = shape.label || { text: "", show: true, size: 13, color: "#12140F" };
  const setLabel = (patch) => ws.updateShape(shape.id, { label: { ...label, ...patch } });

  return (
    <div
      className={cn(
        "overflow-hidden rounded-card border transition-colors",
        active
          ? "border-brand/30 bg-brand/[0.055]"
          : "border-ink/10 bg-white hover:bg-ink/[0.02]",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-2 py-1.5">
        <OrderBtns
          upTitle={t("上移一層")}
          downTitle={t("下移一層")}
          disableUp={first}
          disableDown={last}
          onUp={() => ws.reorder("shape", shape.id, "up")}
          onDown={() => ws.reorder("shape", shape.id, "down")}
        />
        <button
          type="button"
          onClick={() => ws.setSelectedId(shape.id)}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-control min-[1024px]:h-[18px] min-[1024px]:w-[18px]"
          aria-label={t("選取圖形")}
        >
          <span
            className="h-[18px] w-[18px] rounded-control ring-1 ring-ink/10 min-[1024px]:h-full min-[1024px]:w-full"
            style={{ background: shape.color }}
          />
        </button>
        <input
          value={label.text}
          onChange={(event) => setLabel({ text: event.target.value })}
          onFocus={() => ws.setSelectedId(shape.id)}
          placeholder={t("{name}標籤", { name: t(kind.label) })}
          className="wl-card-main min-w-0 flex-1 basis-[12rem] truncate bg-transparent text-title font-semibold text-ink outline-none placeholder:text-ink/65 min-[1024px]:basis-0"
        />
        <span className="ml-auto flex shrink-0 items-center gap-0.5 min-[1024px]:contents">
          <IconBtn
            title={shape.visible ? t("隱藏圖形") : t("顯示圖形")}
            active={shape.visible}
            onClick={() => ws.updateShape(shape.id, { visible: !shape.visible })}
          >
            {shape.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </IconBtn>
          <IconBtn
            title={label.show ? t("隱藏標籤") : t("顯示標籤")}
            active={label.show !== false}
            onClick={() => setLabel({ show: label.show === false })}
          >
            <Tag className="h-3.5 w-3.5" />
          </IconBtn>
          <IconBtn title={t("刪除圖形")} onClick={() => ws.deleteItem(shape.id)}>
            <Trash2 className="h-3.5 w-3.5" />
          </IconBtn>
        </span>
      </div>

      <div className="px-2 pb-1.5">
        <span className="font-mono text-body text-ink/75">{t(kind.label)}</span>
      </div>

      {active && (
        <div className="space-y-3.5 border-t border-white/[0.06] px-3 pb-3.5 pt-3">
          <Field label={t("圖形顏色")}>
            <Swatches
              value={shape.color}
              onChange={(color) => ws.updateShape(shape.id, { color })}
            />
          </Field>
          <RangeRow
            label={t("尺寸")}
            value={shapeSize(shape)}
            min={SHAPE_SIZE_MIN}
            max={SHAPE_SIZE_MAX}
            step={5}
            suffix="%"
            onChange={(size) => ws.updateShape(shape.id, { size })}
          />
          <RangeRow
            label={t("線條粗細")}
            value={shape.weight}
            min={1}
            max={12}
            suffix=" px"
            onChange={(weight) => ws.updateShape(shape.id, { weight })}
          />
          {(shape.kind === "circle" || shape.kind === "rect") && (
            <ToggleRow
              label={t("填充顏色")}
              checked={shape.filled !== false}
              onChange={(filled) => ws.updateShape(shape.id, { filled })}
            />
          )}
          <RangeRow
            label={t("透明度")}
            value={Math.round((shape.opacity ?? 0.95) * 100)}
            min={10}
            max={100}
            step={5}
            suffix="%"
            onChange={(value) => ws.updateShape(shape.id, { opacity: value / 100 })}
          />

          <div className="h-px bg-ink/10" />

          <RangeRow
            label={t("標籤字體大小")}
            value={label.size}
            min={10}
            max={40}
            suffix=" px"
            onChange={(size) => setLabel({ size })}
          />
          <Field label={t("標籤顏色")}>
            <Swatches value={label.color} onChange={(color) => setLabel({ color })} />
          </Field>
        </div>
      )}
    </div>
  );
}