import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { DASH_PRESETS, PALETTE } from "@/lib/mapModel";
import { useLang } from "@/lib/i18n";

/** Up / down pair used to re-order layers; the top entry paints on top. */
export function OrderBtns({ onUp, onDown, upTitle, downTitle, disableUp, disableDown }) {
  const base =
    "grid h-3.5 w-4 place-items-center rounded-[3px] text-[#1A1F1A]/35 transition hover:bg-[#1A1F1A]/[0.08] hover:text-[#1A1F1A]/80 disabled:pointer-events-none disabled:opacity-20";
  return (
    <span className="-my-1 flex shrink-0 flex-col">
      <button type="button" title={upTitle} onClick={onUp} disabled={disableUp} className={base}>
        <ChevronUp className="h-3 w-3" />
      </button>
      <button type="button" title={downTitle} onClick={onDown} disabled={disableDown} className={base}>
        <ChevronDown className="h-3 w-3" />
      </button>
    </span>
  );
}

export function IconBtn({ children, onClick, title, active }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn(
        "grid h-6 w-6 shrink-0 place-items-center rounded-md transition",
        active
          ? "text-[#1A1F1A]/45 hover:bg-[#1A1F1A]/[0.07] hover:text-[#1A1F1A]"
          : "text-[#1A1F1A]/25 hover:bg-[#1A1F1A]/[0.07] hover:text-[#1A1F1A]/70",
      )}
    >
      {children}
    </button>
  );
}

export function Field({ label, children, hint }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-[11.5px] text-[#1A1F1A]/70">{label}</span>
        {hint ? <span className="font-mono text-[10px] text-[#1A1F1A]/45">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

export function RangeRow({ label, value, min, max, step = 1, suffix = "", onChange }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-[11.5px] text-[#1A1F1A]/70">{label}</span>
        <span className="font-mono text-[10.5px] text-[#1A1F1A]/65">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        className="wl-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export function Swatches({ value, onChange }) {
  const { t } = useLang();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {PALETTE.map((color) => (
        <button
          key={color}
          type="button"
          title={color}
          onClick={() => onChange(color)}
          className={cn(
            "h-[20px] w-[20px] rounded-full transition hover:scale-110",
            value?.toLowerCase() === color.toLowerCase()
              ? "ring-2 ring-[#1A1F1A]/55 ring-offset-2 ring-offset-[#FCFBF7]"
              : "ring-1 ring-[#1A1F1A]/15",
          )}
          style={{ background: color }}
        />
      ))}
      <label
        className="relative ml-0.5 grid h-[20px] w-[20px] cursor-pointer place-items-center rounded-full ring-1 ring-[#1A1F1A]/20 transition hover:scale-110"
        style={{
          background:
            "conic-gradient(#E2603A, #D9A03A, #3F7A5A, #2F6E8F, #6E5AA8, #E2603A)",
        }}
        title={t("自訂顏色")}
      >
        <input
          type="color"
          value={value || "#12140F"}
          onChange={(event) => onChange(event.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

/**
 * Dashed presets are drawn as explicit segments instead of `strokeDasharray`:
 * the swatch is only 34 px wide, so a plain dash array would either look solid
 * (one long dash fills the whole sample) or end on a gap. Laying the strokes
 * out by hand guarantees a visible stroke at BOTH ends of the sample.
 */
function legendSegments(dashStr, width = 34) {
  const parts = dashStr
    .trim()
    .split(/\s+/)
    .map((part) => Math.max(2, Math.round(Number(part) / 2)));
  const segments = [];
  let x = 0;
  let index = 0;
  while (x < width - 0.01) {
    const end = Math.min(width, x + parts[index % parts.length]);
    if (index % 2 === 0) segments.push([x, end]);
    x = end;
    index += 1;
  }
  const last = segments[segments.length - 1];
  if (!last || last[1] < width - 1) {
    segments.push([Math.max(width - parts[0], 0), width]);
  }
  return segments;
}

export function DashPicker({ value, color, onChange }) {
  const { t } = useLang();
  const stroke = color || "#12140F";
  return (
    <div className="flex gap-1.5">
      {DASH_PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          title={t(preset.label)}
          aria-label={t(preset.label)}
          aria-pressed={value === preset.id}
          onClick={() => onChange(preset.id)}
          className={cn(
            "flex h-7 flex-1 items-center justify-center rounded-lg border transition",
            value === preset.id
              ? "border-[#2F6B4F]/45 bg-[#2F6B4F]/[0.08]"
              : "border-[#1A1F1A]/12 hover:bg-[#1A1F1A]/[0.04]",
          )}
        >
          <svg width="34" height="10" aria-hidden="true">
            {preset.dash ? (
              legendSegments(preset.dash).map(([from, to], index) => (
                <line
                  key={`seg-${index}`}
                  x1={from}
                  y1="5"
                  x2={to}
                  y2="5"
                  stroke={stroke}
                  strokeWidth="2"
                  strokeLinecap={preset.cap || "round"}
                />
              ))
            ) : (
              <line
                x1="1"
                y1="5"
                x2="33"
                y2="5"
                stroke={stroke}
                strokeWidth="2"
                strokeLinecap={preset.cap || "round"}
              />
            )}
            {preset.arrows && (
              <path
                d="M15 1.4 22 5 15 8.6 17.4 5 Z"
                fill={stroke}
                stroke="#FFFFFF"
                strokeWidth="0.9"
                strokeLinejoin="round"
              />
            )}
          </svg>
        </button>
      ))}
    </div>
  );
}

export function ToggleRow({ label, checked, onChange, hint }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <div className="text-[11.5px] text-[#1A1F1A]/75">{label}</div>
        {hint ? (
          <div className="mt-0.5 text-[10px] leading-snug text-[#1A1F1A]/45">{hint}</div>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-[20px] w-9 shrink-0 rounded-full transition-colors",
          checked ? "bg-[#2F6B4F]" : "bg-[#1A1F1A]/20",
        )}
      >
        <span
          className={cn(
            "absolute top-[3px] h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-all",
            checked ? "left-[19px]" : "left-[3px]",
          )}
        />
      </button>
    </div>
  );
}

export function SectionLabel({ children }) {
  return <div className="px-2 pb-2 text-[11px] font-medium text-[#1A1F1A]/55">{children}</div>;
}