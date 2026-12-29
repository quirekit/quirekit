import { useLayoutEffect, useRef, useState, type ComponentProps, type RefObject } from "react";
import { createPortal } from "react-dom";
import { bindFloatingSelection, floatingAttributes, mdToolbarBottom, observeFloatingSize,
  type MdFloatingAnchor, type MdFloatingSize } from "@quirekit/md-editor/controls";
import { Toolbar } from "../toolbar/toolbar";

/**
 * @param props - Document layer, fixed chrome and the same actions as the caller's fixed toolbar.
 * @returns A measured selection toolbar that scrolls with the source and leaves focus to its input.
 */
export function FloatingSelection({ layer, fixed, commentable, ...toolbar }: ComponentProps<typeof Toolbar> & {
  layer: RefObject<HTMLElement | null>; fixed: RefObject<HTMLElement | null> | null; commentable: boolean;
}) {
  const [position, show] = useState<MdFloatingAnchor | null>(null);
  const [size, measure] = useState<MdFloatingSize | null>(null);
  const surface = useRef<HTMLDivElement>(null), expanded = useRef(false);
  const owner = useRef<ReturnType<typeof bindFloatingSelection> | null>(null);
  const {editor} = toolbar;
  useLayoutEffect(() => {
    const session = bindFloatingSelection(editor, {
      layer: () => layer.current, surface: () => surface.current,
      enabled: () => true, expanded: () => expanded.current,
      commentable: () => commentable,
      stickyTop: () => fixed ? mdToolbarBottom(fixed.current) : 0,
      publish: next => {
        if (!next) { expanded.current = false; measure(null); }
        show(next);
      },
    });
    owner.current = session;
    return () => { owner.current = null; session.dispose(); };
  }, [editor, layer, fixed, commentable]);
  const visible = !!position;
  useLayoutEffect(() => {
    if (visible && surface.current) return observeFloatingSize(surface.current, measure);
  }, [visible]);
  if (!position || !layer.current) return null;
  return createPortal(<div ref={surface} className="md-floating-toolbar" data-md-floating-toolbar="" {...floatingAttributes(position,size)}>
    <Toolbar {...toolbar} onExpanded={open => { expanded.current = open; owner.current?.synchronize(); }}/>
  </div>, layer.current);
}
