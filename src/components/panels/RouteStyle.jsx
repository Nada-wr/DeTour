import { RangeRow, Field, Swatches, DashPicker, ToggleRow } from "./Controls";
import { useLang } from "@/lib/i18n";

export default function RouteStyle({ route, onUpdate }) {
  const { t } = useLang();
  return (
    <div className="space-y-3.5 border-t border-white/[0.06] px-3 pb-3.5 pt-3">
      <Field label={t("顏色")}>
        <Swatches value={route.color} onChange={(color) => onUpdate({ color })} />
      </Field>
      <RangeRow
        label={t("線條粗細")}
        value={route.weight}
        min={1}
        max={16}
        step={1}
        suffix=" px"
        onChange={(weight) => onUpdate({ weight })}
      />
      <Field label={t("線條樣式")}>
        <DashPicker
          value={route.dash}
          color={route.color}
          onChange={(dash) => onUpdate({ dash })}
        />
      </Field>
      <RangeRow
        label={t("透明度")}
        value={Math.round(route.opacity * 100)}
        min={10}
        max={100}
        step={5}
        suffix="%"
        onChange={(value) => onUpdate({ opacity: value / 100 })}
      />
      <ToggleRow
        label={t("顯示名稱標籤")}
        checked={route.showLabel}
        onChange={(showLabel) => onUpdate({ showLabel })}
      />
    </div>
  );
}