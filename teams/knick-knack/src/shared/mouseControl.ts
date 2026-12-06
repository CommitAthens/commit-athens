import { getObjectState, setObjectState } from "./objectState";

/**
 * Mouse fallback: drag to move, wheel to resize. Works when the camera is blocked
 * and lets the game be built before hand tracking is ready. Returns a cleanup fn.
 */
export function attachMouseControl(el: HTMLElement) {
  let dragging = false;

  const toNorm = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width,
      y: (e.clientY - r.top) / r.height,
    };
  };
  const down = (e: PointerEvent) => {
    // Pointer capture would steal the click from buttons (e.g. Play), so leave controls alone.
    if (
      e.target instanceof Element &&
      e.target.closest("button, a, input, label")
    )
      return;
    dragging = true;
    el.setPointerCapture(e.pointerId);
    setObjectState(toNorm(e), "mouse");
  };
  const move = (e: PointerEvent) => {
    if (dragging) setObjectState(toNorm(e), "mouse");
  };
  const up = () => {
    dragging = false;
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    setObjectState(
      { scale: getObjectState().scale * Math.exp(-e.deltaY * 0.001) },
      "mouse",
    );
  };

  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", wheel, { passive: false });
  return () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", up);
    el.removeEventListener("wheel", wheel);
  };
}
