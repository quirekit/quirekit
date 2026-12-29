import { useImperativeHandle, useLayoutEffect, useRef, type RefObject } from "react";
import type { MdCommentsHandle, MdEditorHandle, MdEditorProps } from "../types";

/** Keep parent refs stable while a change of editor switches their command targets.
 * @param ref - Consumer's optional workspace ref.
 * @param editor - Source editor for this mounted document.
 * @param comments - Active discussion commands, absent without the extension.
 * @param open - File action bound to the latest dialog and host state.
 */
export function useMdEditorHandle(
  ref: MdEditorProps["ref"],
  editor: MdEditorHandle["editor"],
  comments: RefObject<MdCommentsHandle | null>,
  open: MdEditorHandle["openFile"]
): void {
  const file = useRef(open);
  useLayoutEffect(() => { file.current = open; });
  useImperativeHandle(ref, () => ({
    editor,
    openFile: (mode, id) => { if (editor && !editor.scope.disposed) file.current(mode, id); },
    showComments: () => comments.current?.comments(),
    setCommentRailVisible: visible => comments.current?.setCommentRailVisible(visible),
  }), [editor, comments]);
}
