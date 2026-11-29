import { useCallback, useEffect, useRef, useState } from "react";
import { useMap } from "react-leaflet";

const HOLD_DELAY = 360;
// A single press can surface as pointerdown + mousedown (+ touchstart on older
// engines). The first one owns the gesture; the rest are echoes of it.
const DEDUPE_MS = 300;

/**
 * Long-press then drag. Leaflet drag handles are intentionally avoided: the
 * shape or label itself becomes the grip once the pointer stays still for a
 * moment, which matches the reference app's behaviour.
 *
 * Two separate things used to break on Android - and they are worth keeping
 * apart, because only the second one is Android specific:
 *
 * 1. The grip was armed from `touchstart` only. Leaflet's DOM bridge fires the
 *    layer event named after the DOM event it received, and every engine with
 *    Pointer Events (Chrome, Safari 13+) delivers a finger as `pointerdown`.
 *    `touchstart` was therefore never re-fired on the layer, so the hold timer
 *    never started in the first place. Grip hosts now also bind `pointerdown`.
 *
 * 2. Once the finger moves, Chrome for Android re-reads `touch-action` and, if
 *    it is not `none`, claims the gesture as a pan: it fires `pointercancel`
 *    a few pixels in and the drag dies after the first nudge. iOS Safari is far
 *    lazier about claiming gestures, which is why only Android looked broken.
 *    So the hook:
 *
 *      a. pins `touch-action: none` on the map container (inline) the moment a
 *         grip is pressed, before the finger can travel, and restores it on
 *         release (the `.wl-grip` class does the same statically);
 *      b. keeps a non-passive `touchmove` listener so no scroll, text selection
 *         or long-press menu can take the gesture back;
 *      c. treats `pointercancel` / `lostpointercapture` as "gesture still
 *         alive" until the touch list is empty - only `touchend` / `touchcancel`
 *         really ends the drag;
 *      d. samples the release position from `changedTouches`, so the drop lands
 *         exactly where the finger left the glass and the document is written
 *         once, on release.
 */
/**
 * Leaflet re-fires only the classic mouse events on a layer: `touchstart` and
 * `pointerdown` are consumed by the map's own touch handlers and never reach
 * `eventHandlers`. That is the first half of the Android bug - the hold timer
 * was bound to `touchstart`, so on a phone it never started at all.
 *
 * So the grip listens on the DOM node Leaflet built for it, and re-binds when
 * that node is replaced (a new icon or a style change means a new element).
 * `refs` is read on every render; element identity decides whether to rebind.
 */
export function useGripPointers(refs, begin) {
  const beginRef = useRef(begin);
  beginRef.current = begin;
  const bound = useRef(new Map());

  useEffect(() => {
    const alive = new Set();
    refs.forEach((ref) => {
      const element = ref?.current?.getElement?.() ?? null;
      if (!element) return;
      alive.add(element);
      if (bound.current.has(element)) return;
      const handler = (event) => beginRef.current(event);
      element.addEventListener("pointerdown", handler, { passive: true });
      element.addEventListener("touchstart", handler, { passive: true });
      element.addEventListener("mousedown", handler);
      bound.current.set(element, () => {
        element.removeEventListener("pointerdown", handler);
        element.removeEventListener("touchstart", handler);
        element.removeEventListener("mousedown", handler);
      });
    });
    [...bound.current.keys()].forEach((element) => {
      if (alive.has(element)) return;
      bound.current.get(element)();
      bound.current.delete(element);
    });
  });

  useEffect(
    () => () => {
      bound.current.forEach((detach) => detach());
      bound.current.clear();
    },
    [],
  );
}

export default function useLongPressDrag({ enabled = true, onStart, onDelta, onEnd } = {}) {
  const map = useMap();
  const stateRef = useRef(null);
  const handlers = useRef({ onStart, onDelta, onEnd });
  handlers.current = { onStart, onDelta, onEnd };
  const [dragging, setDragging] = useState(false);

  const toLatLng = useCallback(
    (client) => {
      const rect = map.getContainer().getBoundingClientRect();
      return map.containerPointToLatLng([client.x - rect.left, client.y - rect.top]);
    },
    [map],
  );

  const stop = useCallback(() => {
    const state = stateRef.current;
    if (!state) return;
    stateRef.current = null;
    if (state.timer) clearTimeout(state.timer);
    window.removeEventListener("pointermove", state.move);
    window.removeEventListener("touchmove", state.move);
    window.removeEventListener("mousemove", state.move);
    window.removeEventListener("pointerup", state.up);
    window.removeEventListener("pointercancel", state.cancelPointer);
    window.removeEventListener("lostpointercapture", state.cancelPointer);
    window.removeEventListener("touchend", state.up);
    window.removeEventListener("touchcancel", state.up);
    window.removeEventListener("mouseup", state.up);
    window.removeEventListener("pointerup", state.cancelPending);
    window.removeEventListener("touchend", state.cancelPending);
    window.removeEventListener("mouseup", state.cancelPending);
    window.removeEventListener("contextmenu", state.blockMenu, true);
    state.container.style.touchAction = state.prevTouchAction;
    if (state.mapDragWasOn) map.dragging.enable();
    document.body.classList.remove("wl-grabbing");
    if (state.armed) {
      setDragging(false);
      handlers.current.onEnd?.();
    }
  }, [map]);

  const begin = useCallback(
    (event) => {
      if (!enabled) return;
      const original = event?.originalEvent ?? event;
      const touch = original?.touches?.[0] ?? original?.changedTouches?.[0];
      const start = touch ?? original;
      if (typeof start?.clientX !== "number") return;

      // Echo of the press we are already holding (pointerdown then mousedown).
      const live = stateRef.current;
      if (live && !live.armed && performance.now() - live.startedAt < DEDUPE_MS) return;

      stop();

      const container = map.getContainer();
      const state = {
        timer: null,
        armed: false,
        startedAt: performance.now(),
        container,
        // Inline value only: the Leaflet class can come and go underneath us.
        prevTouchAction: container.style.touchAction,
        mapDragWasOn: map.dragging.enabled(),
      };
      // No gesture may be claimed from here on, on either platform.
      container.style.touchAction = "none";

      const origin = toLatLng({ x: start.clientX, y: start.clientY });

      const follow = (source, domEvent) => {
        if (typeof source?.clientX !== "number") return;
        // Belt and braces for engines that ignore `touch-action` (older Android
        // WebViews): this also blocks scroll-to-select during the hold.
        if (domEvent?.cancelable) domEvent.preventDefault();
        const at = toLatLng({ x: source.clientX, y: source.clientY });
        handlers.current.onDelta?.(at.lat - origin.lat, at.lng - origin.lng);
      };

      state.move = (moveEvent) => {
        if (!state.armed) return;
        follow(moveEvent.touches?.[0] ?? moveEvent, moveEvent);
      };

      state.up = (upEvent) => {
        if (stateRef.current !== state) return;
        if (state.armed && (upEvent?.type === "touchend" || upEvent?.type === "touchcancel")) {
          const source = upEvent.changedTouches?.[0] ?? upEvent.touches?.[0];
          if (source) follow(source, null);
        }
        stop();
      };

      // Android may cancel the pointer while the finger is still down (a pan or
      // a long-press menu being offered). That is not a release.
      state.cancelPointer = () => {
        if (stateRef.current === state && !state.armed) stop();
      };
      state.cancelPending = () => {
        if (stateRef.current === state && !state.armed) stop();
      };
      state.blockMenu = (menuEvent) => {
        if (stateRef.current === state) menuEvent.preventDefault();
      };

      // Hold the map still until we know whether this is a tap or a hold.
      map.dragging.disable();

      state.timer = setTimeout(() => {
        if (stateRef.current !== state) return;
        state.armed = true;
        setDragging(true);
        document.body.classList.add("wl-grabbing");
        handlers.current.onStart?.();
        window.addEventListener("pointermove", state.move, { passive: false });
        window.addEventListener("touchmove", state.move, { passive: false });
        window.addEventListener("mousemove", state.move, { passive: false });
        window.addEventListener("pointerup", state.up);
        window.addEventListener("pointercancel", state.cancelPointer);
        window.addEventListener("lostpointercapture", state.cancelPointer);
        window.addEventListener("touchend", state.up);
        window.addEventListener("touchcancel", state.up);
        window.addEventListener("mouseup", state.up);
      }, HOLD_DELAY);

      window.addEventListener("pointerup", state.cancelPending);
      window.addEventListener("touchend", state.cancelPending);
      window.addEventListener("mouseup", state.cancelPending);
      window.addEventListener("contextmenu", state.blockMenu, true);
      stateRef.current = state;
    },
    [enabled, map, stop, toLatLng],
  );

  useEffect(() => () => stop(), [stop]);

  return { dragging, begin, stop };
}
