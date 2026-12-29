import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { EditorView } from "@quirekit/cm-view";
import { QuireCommentRail } from "@quirekit/ui-react";
import { anchorsChanged, measureCommentAnchors } from "@quirekit/md-editor-comments/controls";
import type { MsfeEditor } from "@quirekit/msfe-core";

/** @param props - Live document, placed threads and optional mapped draft. @returns The same height-map projection as the Vue rail. */
export function CommentRail({ root, editor, slots, render }: {
  root: RefObject<HTMLElement | null>; editor: MsfeEditor; slots: readonly { id: string; from: number }[]; render: (id: string) => ReactNode;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [anchors, setAnchors] = useState<ReadonlyMap<string, number>>(() => new Map());
  useLayoutEffect(() => {
    const element = rail.current, container = root.current, win = element?.ownerDocument.defaultView;
    if (!win || !element || !container) return;
    let frame = 0;
    // The rail and source scroll together. Source mapping and resize require at most one measurement per frame.
    const update = () => {
      if (frame) return;
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        const view = EditorView.findFromDOM(editor.element);
        if (!view || editor.scope.disposed) return;
        const next = measureCommentAnchors(view, element, slots);
        setAnchors(old => anchorsChanged(old, next) ? next : old);
      });
    };
    const observer = new win.ResizeObserver(update);
    observer.observe(container);
    update();
    return () => { observer.disconnect(); win.cancelAnimationFrame(frame); };
  }, [editor, root, slots]);
  return <div ref={rail}><QuireCommentRail items={slots.flatMap(slot => {
    const anchorTop = anchors.get(slot.id);
    return anchorTop === undefined ? [] : [{ ...slot, anchorTop }];
  })} renderItem={item => render(item.id)} /></div>;
}
