import { useCallback, useLayoutEffect, useState } from "react";
import { bindBlockLinkActivation, restoreBlockEditorFocus, selectBlockLink, type BlockFontTarget } from "@quirekit/block-editor/controls";
import type { Editor } from "@quirekit/core-react";
import { BlockFonts } from "./dialogs";
import { BlockLink } from "./link";
import type { BlockToolbarTools, BlockToolTask, BlockToolFrame } from "./types";

/**
 * @param editor - Current editor session.
 * @param editable - Live permission, which also invalidates pending form edits.
 * @param root - Optional mounted product content with delegated link gestures.
 * @returns Selection tasks owned independently of the toolbar that launched them.
 */
export function useBlockTools(editor: Editor, editable: boolean, root?: HTMLElement): BlockToolbarTools {
  const [target,setTarget] = useState<BlockFontTarget>("all");
  const [task,setTask] = useState<BlockToolTask | null>(null);
  const openLink = useCallback((editing: boolean) => {
    const source = selectBlockLink(editor, editing);
    setTask(source ? {type:"link", target:source, editing} : null);
  }, [editor]);
  const close = useCallback((focus = true) => {
    setTask(null);
    if (focus) restoreBlockEditorFocus(editor);
  }, [editor]);
  useLayoutEffect(() => { setTask(null); }, [editor,editable]);
  useLayoutEffect(() => root ? bindBlockLinkActivation(editor,root,openLink) : undefined, [editor,root,openLink]);
  return {target, setTarget, task, setTask, openLink, close};
}

/** @param props - Active selection task and optional product attachment. @returns Exactly one form, including standalone toolbar use. */
export function BlockToolDialogs({editor,tools,frame}: {editor:Editor; tools:BlockToolbarTools; frame?:BlockToolFrame}) {
  const {task,close} = tools;
  if (!task) return null;
  if (task.type === "fonts") return <BlockFonts editor={editor} state={task.state} close={close}/>;
  return <BlockLink {...{editor,task,tools}} {...frame && {frame}}/>;
}
