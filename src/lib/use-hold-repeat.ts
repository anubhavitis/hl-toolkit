import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

const HOLD_DELAY_MS = 400;
const REPEAT_MS = 70;

// Runs the action on press, then repeatedly while held. The action returns false to stop.
export function useHoldRepeat(action: () => boolean) {
  const latest = useRef(action);
  latest.current = action;
  const release = useRef(() => {});
  useEffect(() => () => release.current(), []);

  const press = (event: PointerEvent) => {
    if (event.button !== 0) return;
    release.current();
    let timer: number | undefined;
    const stop = () => {
      window.clearTimeout(timer);
      for (const type of ["pointerup", "pointercancel", "blur"]) window.removeEventListener(type, stop);
    };
    const tick = () => {
      if (latest.current()) timer = window.setTimeout(tick, REPEAT_MS);
      else stop();
    };
    release.current = stop;
    for (const type of ["pointerup", "pointercancel", "blur"]) window.addEventListener(type, stop);
    if (latest.current()) timer = window.setTimeout(tick, HOLD_DELAY_MS);
  };

  return {
    onPointerDown: press,
    // Screen readers click without a pointer press.
    onClick: (event: MouseEvent) => void (event.detail === 0 && latest.current()),
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
  };
}
