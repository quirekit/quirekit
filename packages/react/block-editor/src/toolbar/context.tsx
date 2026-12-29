import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { bindBlockListMarker, bindBlockSelectionToolbar, localizeBlockEntries,
  type BlockListMarkerMenu, type BlockSelectionRect } from "@quirekit/block-editor/controls";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui-react";
import { QuireMenu, useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import { BlockToolbar } from "./surface";
import type { BlockToolbarProps, BlockToolFrame } from "./types";

/** @param props - Mounted viewport and optional host contributions. @returns Text selection and list marker actions. */
export function BlockContextTools({frame, ...props}: BlockToolbarProps & {frame: BlockToolFrame}) {
  const {editor} = props;
  const {viewport, documentHost} = frame;
  const blocked = useRef(false);
  const toolbar = useRef<ReturnType<typeof bindBlockSelectionToolbar> | null>(null);
  const [rect,setRect] = useState<BlockSelectionRect | null>(null);
  const anchor = useMemo(() => rect ? {x:rect.x, y:rect.y, rects:[rect]} : null, [rect]);
  const [menu,setMenu] = useState<BlockListMarkerMenu | null>(null);
  const locale = useQuireKitLocale();
  const t = useBlockCopy();
  useLayoutEffect(() => {
    blocked.current = !!props.tools?.task;
    if (blocked.current) toolbar.current?.close();
  },[props.tools?.task]);
  useLayoutEffect(() => {
    const selection = bindBlockSelectionToolbar(editor,viewport,setRect,() => blocked.current);
    toolbar.current = selection;
    const release = bindBlockListMarker(editor,viewport,setMenu);
    return () => { release(); selection.destroy(); toolbar.current = null; };
  },[editor,viewport]);
  const marker = menu?.anchor();
  if (menu && marker) return <QuireMenu ariaLabel={t("列表操作")} open items={localizeBlockEntries(locale,menu.items)}
    anchorPoint={marker} width="208px" onSelect={menu.execute} onOpenChange={open => { if (!open) menu.close(); }}/>;
  if (!anchor) return null;
  return <EditorUIAnchoredOverlay show label={t("文字快捷操作")} placement="top-start" layer="chrome"
    anchor={anchor} viewport={viewport} documentHost={documentHost}
    resolveAnchor={() => {toolbar.current?.measure(); return anchor;}} onOpenChange={open => {if (!open) toolbar.current?.close();}}>
    <div data-block-selection-toolbar="" data-compact={props.compact || undefined} onPointerDown={event => event.stopPropagation()}>
      <BlockToolbar {...props} workspace selection/>
    </div>
  </EditorUIAnchoredOverlay>;
}
