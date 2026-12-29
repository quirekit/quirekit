import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { Editor } from "@quirekit/core-react";
import { blockHoverToolsSuspended, BLOCK_INSERT_MENU_WIDTH, blockInsertionSlot, blockRailMetrics, blockRailPosition, blockStructureMenuItems, createBlockRail, createBlockRailPresenter,
  blockActionDirectory, insertBesideBlock, localizeBlockEntries, runBlockMenuAction,
  prepareEditorBlockMenu, restoreBlockEditorFocus, type BlockRailState } from "@quirekit/block-editor/controls";
import { QuireActionMenu, QuireBlockHandle, QuireIcon, QuireIconButton, QuireMenu, QuireMenuItems, QuireMenuSeparator, QuireMenuSubmenu,
  QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger, useQuireKitLocale } from "@quirekit/ui-react";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui-react";
import { BlockInsertList, BlockInsertPicker } from "../toolbar/insert";
import { useBlockCopy } from "./copy";

/** @param props - Product viewport and mounted session. @returns Hover, drag, insertion and structural menu states. */
export function BlockRail({editor, viewport, documentHost, feedback}: {
  editor: Editor; viewport: HTMLElement; documentHost: HTMLElement; feedback: (message: string) => void;
}) {
  const [state, setState] = useState<BlockRailState>();
  const rail = useRef<ReturnType<typeof createBlockRail> | null>(null);
  const locale = useQuireKitLocale();
  const t = useBlockCopy();
  const present = useMemo(() => createBlockRailPresenter(editor),[editor,locale]);
  useLayoutEffect(() => {
    rail.current = createBlockRail(editor,viewport,setState,() => blockHoverToolsSuspended(editor));
    return () => { rail.current?.destroy(); rail.current = null; };
  }, [editor,viewport]);
  const [context, setContext] = useState<ReturnType<typeof prepareEditorBlockMenu>>(null);
  const source = state?.menu === "block" ? state.target : null;
  useLayoutEffect(() => {
    const session = source?.blocks.length === 1 ? prepareEditorBlockMenu(editor,source.block.from) : null;
    setContext(session);
    return () => session?.dispose();
  }, [editor,source]);
  if (!state?.hover || !state.anchor) return null;
  const {target, menu, preview, snapshot, anchor, hover} = state;
  const {control, gap} = blockRailMetrics;
  const mark = present(hover.block.node);
  const {x:left, y:top} = blockRailPosition(anchor, mark.empty);
  const handle = {
    label:t("拖动或打开块菜单"), "data-block-type":mark.id, "aria-description":t(mark.label),
    "aria-expanded":menu === "block", "aria-haspopup":"menu" as const,
    onPointerDown:(event:PointerEvent) => rail.current?.press(event.nativeEvent),
    onKeyDown:(event:KeyboardEvent) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); rail.current?.open(); } }
  };
  const point = {x:left,y:top + control};
  const close = () => rail.current?.close();
  const host = { documentHost, viewport, label: t("块操作"), onOpenChange: (open: boolean) => { if (!open) close(); } };
  const style = { "--qk-block-handle-size":control + "px", gap} as CSSProperties;
  const items = localizeBlockEntries(locale,blockStructureMenuItems(target,locale));
  /** @param key - Captured menu intent. Preserve the source while the clipboard is pending. */
  async function execute(key: string) {
    if (key.includes("/")) {
      restoreBlockEditorFocus(editor);
      context?.execute(key);
      rail.current?.close();
      return;
    }
    rail.current?.close();
    const message = target && await runBlockMenuAction(editor,target,key);
    if (message) feedback(message);
  }
  if (preview) return <>
    {snapshot && <EditorUIAnchoredOverlay {...host} show unconstrained anchor={preview}>
      <div className="qk-block-drag-ghost" aria-hidden="true" inert data-block-ghost=""
        ref={node => { if (node && !node.contains(snapshot.dom)) node.append(snapshot.dom); }}
        style={{width:snapshot.width,height:snapshot.height}}/>
    </EditorUIAnchoredOverlay>}
    {preview.line && <EditorUIAnchoredOverlay {...host} show unconstrained anchor={preview.line}>
      <div data-block-drop-line="" className="qk-block-drop-indicator" style={{width:preview.line.width}}/>
    </EditorUIAnchoredOverlay>}
  </>;
  return <>
    <EditorUIAnchoredOverlay {...host} show unconstrained layer="chrome" anchor={{x:left,y:top}}>
      <div className="qk-block-gutter" data-block-rail="" style={style}>
        {mark.empty && !anchor.compact && <QuireIconButton className="qk-block-gutter__insert" label={t("插入块")} variant="ghost" size="xs"
          onPointerDown={event => event.preventDefault()} onClick={() => rail.current?.open("insert")}><QuireIcon name="plus"/></QuireIconButton>}
        {anchor.compact ? <QuireIconButton {...handle} className="qk-block-gutter__handle" variant="outline" size="xs" inline>
          <QuireIcon name="gripVertical"/>
        </QuireIconButton> : <QuireTooltipRoot disabled={!!menu}>
          <QuireTooltipTrigger asChild>
            <QuireBlockHandle {...handle} className="qk-block-gutter__handle" badge={mark.badge} icon={mark.icon} tone={mark.tone}/>
          </QuireTooltipTrigger>
          <QuireTooltipContent content={t("{label} · 点击打开菜单，拖动调整顺序",{label:t(mark.label)})}/>
        </QuireTooltipRoot>}
      </div>
    </EditorUIAnchoredOverlay>
    {menu === "block" && target && anchor.narrow ? <QuireActionMenu open presentation="bottom" title={host.label}
      actions={blockActionDirectory(editor,target,context?.items ?? [],locale)} onOpenChange={host.onOpenChange}
      execute={({value,path}) => {
        const side = path[0];
        if (side !== "before" && side !== "after") return execute(value);
        if (!insertBesideBlock(editor,target,side,value.slice(side.length+1),close))
          throw new Error(t("插入位置已变化，请重新打开菜单"));
      }}/> : menu && target && <EditorUIAnchoredOverlay {...host} show anchor={point} placement="bottom-start">
        {menu === "insert"
          ? <BlockInsertPicker editor={editor} open destination={blockInsertionSlot(target,"before")} onClose={close} onOpenChange={host.onOpenChange}/>
          : <QuireMenu open positioned={false} portalled={false} ariaLabel={host.label} closeOnSelect={false} width="208px"
              onOpenChange={host.onOpenChange} onKeyDown={event => rail.current?.restoreAfterEscape(event.nativeEvent)}>
            {context && context.items.length > 0 && <><QuireMenuItems items={localizeBlockEntries(locale,context.items)}
              onSelect={execute} closeOnSelect={false}/><QuireMenuSeparator/></>}
            {items.map(item => item.value === "before" || item.value === "after" ?
              <QuireMenuSubmenu key={item.value} trigger={item.label} width={BLOCK_INSERT_MENU_WIDTH}
                leading={item.icon && <QuireIcon name={item.icon}/>}>
                <BlockInsertList editor={editor} destination={blockInsertionSlot(target,item.value)} onClose={close}/>
              </QuireMenuSubmenu>
              : <QuireMenuItems key={item.value} items={[item]} onSelect={execute} closeOnSelect={false}/>)}
          </QuireMenu>}
      </EditorUIAnchoredOverlay>}
  </>;
}
