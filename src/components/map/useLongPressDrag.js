import { useCallback, useEffect, useRef, useState } from "react";
import { useMap } from "react-leaflet";

const HOLD_DELAY = 360;

/**
 * Long-press then drag. Leaflet drag handles are intentionally avoided: the
 * shape or label itself becomes the grip once the pointer stays still for a
 * moment, which matches the reference app's behaviour.
 */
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
    window.removeEventListener("pointerup", state.up);
    window.removeEventListener("pointercancel", state.up);
    window.removeEventListener("pointerup", state.cancelPending);
    map.dragging.enable();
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
      const touch = original?.touches?.[0] ?? original?.changedTouches?.[0] ?? original;
      if (typeof touch?.clientX !== "number") return;

      stop();
      const origin = toLatLng({ x: touch.clientX, y: touch.clientY });
      const state = { timer: null, armed: false };

      state.move = (moveEvent) => {
        if (!state.armed) return;
        const point = moveEvent.touches?.[0] ?? moveEvent;
        if (typeof point.clientX !== "number") return;
        moveEvent.preventDefault?.();
        const at = toLatLng({ x: point.clientX, y: point.clientY });
        handlers.current.onDelta?.(at.lat - origin.lat, at.lng - origin.lng);
      };
      state.up = () => stop();
      state.cancelPending = () => {
        if (stateRef.current === state && !state.armed) stop();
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
        window.addEventListener("pointerup", state.up);
        window.addEventListener("pointercancel", state.up);
      }, HOLD_DELAY);

      window.addEventListener("pointerup", state.cancelPending);
      stateRef.current = state;
    },
    [enabled, map, stop, toLatLng],
  );

  useEffect(() => () => stop(), [stop]);

  return { dragging, begin, stop };
}
