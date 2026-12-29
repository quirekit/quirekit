import { createPortal } from "react-dom";
import { useLayoutEffect, useRef, useState } from "react";
import { bindClassicEditBarInput, classicEditBarRows, projectClassicEditBar,
  resolveBuiltinClassicEditorMessage as message } from "@quirekit/classic-editor/shared";
import { useEditorState, type Editor } from "@quirekit/core-react";
import { editorToolLabels, projectHistoryTools } from "@quirekit/editor-ui-react";
import { QuireEditBar, QuireToolbar, type QuireKitToolbarEntry } from "@quirekit/ui-react";
import { OutlinePane } from "../outline";
import type { ClassicRibbonModel } from "../types";

/** @param editor - Current command owner. @returns Only the two availability bits relevant to the compact title row. */
function historyFlags(editor: Editor) {
  return (editor.can().undo?.() ? 1 : 0) | (editor.can().redo?.() ? 2 : 0);
}

/** @param props - Document and history controls. @returns Persistent history even when another task owns the ribbon. */
export function MobileHistory({ editor, en, execute }: {editor: Editor; en: boolean; execute: ClassicRibbonModel["execute"]}) {
  const flags = useEditorState(editor, historyFlags) ?? 0;
  const items = projectHistoryTools({canUndo:!!(flags & 1), canRedo:!!(flags & 2)}, !editor.isEditable, editorToolLabels(en));
  const label = message(en ? "en" : "zh-CN","history");
  return <div className="qk-classic-editor__mobile-history">
    <QuireToolbar label={label} items={[{kind:"group", value:"group:history", label, children:items}]} variant="plain" mode="mobile"
      overflow="visible" preserveFocus onExecute={event => execute(event.value)}/>
  </div>;
}

/**
 * @param panel - Active edit-bar panel.
 * @param items - Projected fields and contributions of the standalone basic kit.
 * @returns The subset for this category. Plugins keep their registered actions.
 */
function basicPanel(panel:string, items:readonly QuireKitToolbarEntry[]) {
  return items.filter(item => {
    if (item.value === "undo" || item.value === "redo") return false;
    if (panel === "insert" || panel !== "tab:home" && panel.startsWith("tab:")) return true;
    if (item.value === "search") return panel === "tab:home";
    return panel === (["style","bullets","numbers","quote"].includes(item.value) ? "paragraph" : "text");
  });
}

/** @param props - The active desktop command model plus navigation state. @returns Mobile editing on the same document. */
export function MobileBar({ owner, editor, en, panel, change, model }: {
  owner: Document;
  editor:Editor; en:boolean; panel:string | null; change:(panel:string|null)=>void; model:ClassicRibbonModel;
}) {
  const [outline, showOutline] = useState(false);
  const [typing, setTyping] = useState(editor.isFocused);
  const guard = useRef<ReturnType<typeof bindClassicEditBarInput> | null>(null);
  const open = useRef(false);
  const locale = en ? "en" : "zh-CN";
  useLayoutEffect(() => { open.current = panel !== null; }, [panel]);
  useLayoutEffect(() => {
    const binding = guard.current = bindClassicEditBarInput(editor, owner, () => open.current);
    const focus = () => setTyping(true);
    const blur = () => setTyping(false);
    editor.on("focus",focus);
    editor.on("blur",blur);
    return () => {
      binding.destroy();
      guard.current = null;
      editor.off("focus",focus);
      editor.off("blur",blur);
    };
  }, [editor,owner]);
  const label = message(locale,"outline");
  const region = editor.view.dom.closest<HTMLElement>(".qk-editor-workspace__body");
  useLayoutEffect(() => {
    if (!outline) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") showOutline(false); };
    owner.addEventListener("keydown", close);
    return () => owner.removeEventListener("keydown", close);
  }, [outline, owner]);
  const entries = projectClassicEditBar(model.tabs, {
    text:message(locale,"text"), paragraph:en ? "Paragraph" : "段落", insert:message(locale,"insert"), outline:label
  }, true, value => value === panel ? classicEditBarRows((model.mobileItems ?? basicPanel)(value, model.items)) : []);
  return <>
    <QuireEditBar label={message(locale,"documentTasks")} entries={entries} panel={panel} onPanelChange={next => { showOutline(false); change(next); }}
      portalTarget={owner.body} keyboard={typing} {...model.renderers && {renderers:model.renderers,context:model.rendererContext}} renderItem={model.renderItem} renderContent={model.renderContent}
      onKeyboardRequest={request => {
        if (request === "show") {
          showOutline(false);
          guard.current?.returnToTyping(() => editor.mountedView?.focus());
        } else if (owner.activeElement instanceof HTMLElement && editor.mountedView?.dom.contains(owner.activeElement)) {
          owner.activeElement.blur();
        }
      }}
      onExecute={event => {
        if (event.path[0] !== "outline") return model.execute(event.value);
        change(null);
        showOutline(true);
      }}/>
    {outline && region && createPortal(<OutlinePane editor={editor} en={en} compact open toggle={() => showOutline(false)}/>, region)}
  </>;
}
