import { useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import type { Editor } from "@quirekit/core-react";
import { blockSuggestionList, chooseBlockSuggestion, createBlockSuggestions, type BlockSuggestionState } from "@quirekit/block-editor/controls";
import { QuireIcon, QuireFileIcon, QuireCommandList, QuirePopoverRoot, QuirePopoverAnchor, QuirePopoverContent,
  QuireScrollArea, useQuireKitLocale } from "@quirekit/ui-react";

/** @param props - Mounted input and transient status channel. @returns Virtual keyboard navigation retaining native document focus. */
export function BlockSuggestions({editor, root, portalTarget, feedback}: {
  editor: Editor; root: HTMLElement; portalTarget: HTMLElement; feedback: (message: string) => void
}) {
  const [state,setState] = useState<BlockSuggestionState | null>(null);
  const picker = useRef<ReturnType<typeof createBlockSuggestions> | null>(null);
  const list = useRef<ComponentRef<typeof QuireCommandList>>(null);
  const locale = useQuireKitLocale();
  useLayoutEffect(() => {
    const controller = createBlockSuggestions(editor,root,setState,event => list.current?.handleKeydown(event) ?? false);
    picker.current = controller;
    return () => {controller.destroy(); picker.current = null;};
  }, [editor,root]);
  if (!state) return null;
  const files = "files" in state;
  const menu = blockSuggestionList(editor, state, locale);
  return <QuirePopoverRoot open autoFocus={false} restoreFocus={false} placement="bottom-start" onOpenChange={open => {if (!open) picker.current?.close();}}>
    <QuirePopoverAnchor><span aria-hidden="true" className="qk-block-slash-anchor" style={{ left: state.anchor.x, top: state.anchor.y }} /></QuirePopoverAnchor>
    <QuirePopoverContent portalTarget={portalTarget} width={menu.width}
      showArrow={false} padding="none" border="subtle" aria-label={menu.title}>
      <QuireScrollArea className={files ? "qk-attachment-mentions" : ""} scrollbarVisibility={files ? "auto" : "always"}
        viewportClass={files ? "" : "qk-block-insert-viewport"}>
        {menu.items.length ? <QuireCommandList ref={list} label={menu.label} focusOwner={state.owner} items={menu.items}
          renderLeading={({index}) => {
            const item = menu.items[index]!;
            return item.file ? <QuireFileIcon name={item.file.name} mediaType={item.file.mime} size={20}/> : <QuireIcon name={item.icon}/>;
          }}
          onSelect={value => {
            picker.current?.close();
            chooseBlockSuggestion(editor,state,value,feedback);
          }}/> : <p role="status" className="qk-type-helper qk-block-insert-message">{menu.empty}</p>}
      </QuireScrollArea>
    </QuirePopoverContent>
  </QuirePopoverRoot>;
}
