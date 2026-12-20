import { useLayoutEffect, useRef } from "react";

/**
 * @param open - Effective root visibility.
 * @returns The actual trigger, which receives Ark's deferred focus restoration.
 */
export function useMenuTrigger(open: boolean) {
  const trigger = useRef<HTMLButtonElement>(null);
  const previous = useRef(open);
  useLayoutEffect(() => {
    const closed = previous.current && !open;
    previous.current = open;
    const button = trigger.current;
    if (!closed || !button) return;
    const doc = button.ownerDocument;
    const target = doc.activeElement;
    if (!target || target === button || target === doc.body || target.closest('[role="menu"]') || !("focus" in target)) return;
    // A command already focused its editor. Guard only the close turn, keeping future Tab and pointer focus independent.
    const restore = () => {
      if (target.isConnected && doc.activeElement === button) (target as HTMLElement).focus({ preventScroll: true });
    };
    button.addEventListener("focus", restore, { once: true });
    const release = () => button.removeEventListener("focus", restore);
    const timer = setTimeout(release, 0);
    return () => { clearTimeout(timer); release(); };
  }, [open]);
  return trigger;
}
