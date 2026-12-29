import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createMdCaretPositioner, type MdCaretPopupOptions } from "@quirekit/md-editor/controls";

/**
 * @param layer - Native scroll-local overlay origin.
 * @param options - Active editor input and projected caret.
 * @param content - List identity to track intrinsic growth inside an unchanged scroll box.
 * @returns Ref and presentation shared by source-anchored menus.
 */
export function useMdCaretPopup(layer:RefObject<HTMLElement | null>,options:MdCaretPopupOptions,content:unknown) {
  const current = useRef(options), surface = useRef<HTMLDivElement>(null);
  const [value,setValue] = useState<ReturnType<ReturnType<typeof createMdCaretPositioner>["read"]>>();
  const [owner] = useState(() => createMdCaretPositioner({
    element: () => current.current.element(), line: () => current.current.line(), revision: () => current.current.revision(),
    chromeBottom: () => current.current.chromeBottom(), cap: () => current.current.cap(),
    get scroller() { return current.current.scroller; }, dismiss: () => current.current.dismiss(),
  },setValue));
  useLayoutEffect(() => { current.current = options; owner.update(layer.current); });
  useLayoutEffect(() => { if (surface.current) return owner.attach(surface.current); },[owner]);
  useLayoutEffect(() => owner.measure(),[owner,content]);
  return { surface, side:value?.placement?.side, style:value?.style, ready:value?.ready };
}
