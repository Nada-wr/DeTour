import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, Circle, MapPin, Minus, Square, Waypoints, X } from "lucide-react";
import { SHAPE_KINDS } from "@/lib/mapModel";
import { useLang } from "@/lib/i18n";

const ICONS = {
  circle: Circle,
  rect: Square,
  point: MapPin,
  arrow: ArrowUpRight,
  line: Minus,
  cross: X,
  polyline: Waypoints,
};

/* Natural width of the 3-column grid, and the breathing room the menu keeps
   from either edge of the viewport. */
const MENU_WIDTH = 252;
const VIEWPORT_GAP = 12;

/**
 * Pop-up shape picker for the tool dock.
 *
 * It used to hang off the left edge of its trigger (`left-0`), so on a narrow
 * portrait phone the trigger sat so close to the right edge that half the menu
 * — the third column of shapes — ended up off screen and untappable.
 *
 * Now the menu is centred on the trigger and then clamped into the viewport:
 * its horizontal centre lines up with the button's centre, and when that would
 * push it past an edge it is nudged back so a 12px gutter always survives on
 * both sides. Measuring in a layout effect (before the first paint) keeps the
 * menu from flashing in the wrong spot; the offsets are relative to the
 * positioned trigger wrapper, which is what the absolute element resolves
 * against.
 */
export default function ShapeMenu({ onPick }) {
  const { lang, t } = useLang();
  const ref = useRef(null);
  // null until measured: the wrapper is positioned at the trigger edge for that
  // one frame, and the layout effect below replaces it before anything paints.
  const [left, setLeft] = useState(null);

  useLayoutEffect(() => {
    const place = () => {
      const menu = ref.current;
      const host = menu?.offsetParent;
      if (!menu || !host) return;
      const hostRect = host.getBoundingClientRect();
      const width = menu.offsetWidth || MENU_WIDTH;
      const viewport = document.documentElement.clientWidth || window.innerWidth;
      const center = hostRect.left + hostRect.width / 2;
      const minLeft = VIEWPORT_GAP;
      const maxLeft = Math.max(minLeft, viewport - VIEWPORT_GAP - width);
      const wanted = Math.min(maxLeft, Math.max(minLeft, center - width / 2));
      setLeft(wanted - hostRect.left);
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("orientationchange", place);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("orientationchange", place);
    };
    // Re-measure when the language changes: the labels swap length, and the
    // dock buttons around the trigger can shift with them.
  }, [lang]);

  return (
    <div
      ref={ref}
      style={left === null ? { left: 0 } : { left: `${left}px` }}
      className="wl-menu-in absolute bottom-[54px] z-30 w-[252px] max-w-[calc(100vw-24px)] rounded-card border border-ink/10 bg-white/[0.98] p-2 shadow-[0_22px_48px_-22px_rgba(26,31,26,0.5)] backdrop-blur-xl"
    >
      <div className="px-2 pb-1.5 pt-1 text-micro font-semibold uppercase tracking-[0.14em] text-ink/75">
        {t("選擇圖形")}
      </div>
      <div className="grid grid-cols-3 gap-1">
        {SHAPE_KINDS.map((kind) => {
          const Icon = ICONS[kind.id] || Circle;
          return (
            <button
              key={kind.id}
              type="button"
              onClick={() => onPick(kind.id)}
              className="flex flex-col items-center gap-1 rounded-card px-1 py-2 text-body text-ink/75 transition hover:bg-brand/[0.08] hover:text-brand"
            >
              <Icon className="h-4 w-4" />
              {t(kind.label)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
