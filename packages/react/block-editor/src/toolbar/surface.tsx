import { useState } from "react";
import { useEditorState, type Editor } from "@quirekit/core-react";
import { blockCompactSelectionItems, blockParagraphFields, blockSelectionRows, blockToolbarItems, localizeBlockEntries, readBlockFormatting, readBlockListFeature,
  readBlockParagraphFeature, restoreBlockEditorFocus, runBlockToolbarAction, type BlockFontTarget, type BlockToolbarContext } from "@quirekit/block-editor/controls";
import { bindEditorToolbar } from "@quirekit/editor-ui-react";
import { QuireToolbar, useQuireKitLocale, useQuireNarrowLayout, type QuireKitToolbarRendererScope, type QuireToolbarProps } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import { BlockColor, BlockField } from "./fields";
import { BlockList, BlockParagraph, BlockUnderline } from "./popups";
import { BlockInsert } from "./insert";
import { BlockToolDialogs, useBlockTools } from "./tools";
import { BlockSearch } from "./search";
import type { BlockToolbarProps } from "./types";

/** @param scope - Public toolbar owner. @returns The shared format projection plus local script-target state. */
function control(scope: QuireKitToolbarRendererScope) {
  const {editor, format, target} = scope.context as BlockToolbarContext & {target: BlockFontTarget};
  return {scope, editor, state:format, target};
}

const renderers: QuireToolbarProps["renderers"] = {
  field: ({scope}) => <BlockField {...control(scope)}/>,
  color: ({scope}) => <BlockColor {...control(scope)}/>,
  insert: ({scope}) => <BlockInsert {...control(scope)}/>,
  paragraph: ({scope}) => <BlockParagraph {...control(scope)}/>,
  underline: ({scope}) => <BlockUnderline {...control(scope)}/>
};

/** @param editor - Live session. @returns Bounded selection summary and installed history commands. */
function select(editor: Editor) {
  const can = editor.can();
  const lists = readBlockListFeature(editor);
  const state = readBlockFormatting(editor.state.pm, 256, lists, readBlockParagraphFeature(editor));
  // StarterKit uses nested list nodes. The Block extension owns its own list identifiers.
  const list = lists ? state.list : editor.isActive("bulletList") ? "bullet" as const
    : editor.isActive("orderedList") ? "ordered" as const : null;
  return {state:{...state, list}, undo:can.undo?.() ?? false, redo:can.redo?.() ?? false};
}

/** @param a - Previous visible state. @param b - Next projection. @returns Whether all displayed fields are unchanged. */
function equal(a: ReturnType<typeof select>, b: ReturnType<typeof select>) {
  const l = a.state, r = b.state;
  return a.undo === b.undo && a.redo === b.redo && l.font === r.font && l.size === r.size && l.block === r.block
    && l.fonts.eastAsia === r.fonts.eastAsia && l.fonts.latin === r.fonts.latin && l.fonts.complexScript === r.fonts.complexScript
    && l.underlineStyle === r.underlineStyle && l.underlineColor === r.underlineColor
    && blockParagraphFields.every(item => l.paragraph?.[item.field] === r.paragraph?.[item.field])
    && l.paragraph?.alignment === r.paragraph?.alignment && l.list === r.list && l.color === r.color && l.background === r.background && l.painter === r.painter
    && l.hasCopiedFormat === r.hasCopiedFormat && Object.keys(l.marks).every(key => l.marks[key] === r.marks[key]);
}

/** @param props - Live editor and host contributions. @returns Product and embedded toolbar backed by one command catalog. */
export function BlockToolbar({editor, options, compact, workspace, selection, onSearch, feedback, tools}: BlockToolbarProps) {
  const snapshot = useEditorState(editor, select, equal);
  const local = useBlockTools(editor, !options.readOnly);
  const {target, setTarget, openLink, setTask} = tools ?? local;
  const [dialog, setDialog] = useState("");
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const narrow = useQuireNarrowLayout(root, 560);
  const locale = useQuireKitLocale();
  const t = useBlockCopy();
  if (!snapshot) return null;
  const {state, undo, redo} = snapshot;
  const mobile = compact ?? narrow;
  const locked = !!options.readOnly;
  const items = blockToolbarItems(editor, state, !locked, undo, redo);
  const toolbar = bindEditorToolbar(localizeBlockEntries(locale, items), options.toolbarPlugins, "home", locked);
  /** @param key - Routed command, excluding host plugin ownership. */
  function execute(key: string) {
    if (key === "search") return onSearch ? onSearch() : setDialog(key);
    if (locked) return;
    if (key === "link") return openLink(true);
    if (key === "font-settings") return setTask({type:"fonts", state});
    if (key.startsWith("font-target:")) return setTarget(key.slice(12) as BlockFontTarget);
    const message = runBlockToolbarAction(editor,key);
    if (message) feedback?.(message);
  }
  /** Dismiss the current task and return keyboard control to the retained view. */
  function close() { setDialog(""); restoreBlockEditorFocus(editor); }
  const layout = !selection ? {items:toolbar.items}
    : mobile ? {items:blockCompactSelectionItems(toolbar.items)}
    : {rows:localizeBlockEntries(locale,blockSelectionRows(toolbar.items))};
  const controls = <QuireToolbar label={t(selection ? "文字快捷操作" : "文档格式")} preserveFocus
    {...layout} className={selection ? "" : "qk-block-editor__format-toolbar"}
    renderers={renderers} context={{editor, format:state, editable:!locked, undo, redo, target} satisfies BlockToolbarContext & {target: BlockFontTarget}}
    align={selection ? "start" : "center"} variant={selection ? "elevated" : "outlined"} sizing={selection && !mobile ? "units" : "natural"}
    mode={mobile ? "mobile" : "desktop"}
    overflow={mobile ? "collapse" : "scroll"} popupPresentation={mobile ? "bottom" : "anchored"}
    renderContent={scope => scope.item.value === "bulletList" || scope.item.value === "orderedList" ? <BlockList {...control(scope)}/> : null}
    onExecute={event => {
      if (event.source === "custom" && event.value === "insert" && event.payload === undefined) return;
      toolbar.execute(editor,event.value,value => execute(event.source === "custom" && typeof event.payload === "string" ? event.payload : value));
    }}/>;
  return <>
    {workspace ? controls : <div className="qk-editor-workspace__toolbar" ref={setRoot}>{controls}</div>}
    {!tools && <BlockToolDialogs editor={editor} tools={local}/>}
    {dialog === "search" && <BlockSearch editor={editor} close={close}/>}
  </>;
}
