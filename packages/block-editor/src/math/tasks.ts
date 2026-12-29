import type { Editor } from "@quirekit/core";
import type { BlockMathOpenOptions, BlockMathRequest } from "./types";

const hosts = new WeakMap<Editor, (request: BlockMathRequest) => void>();

/** @param request - Captured selection or existing formula. @returns Product title key for either dialog adapter. */
export function blockMathTitle(request: BlockMathRequest): string {
  return request.node ? "编辑公式" : request.display ? "插入块级公式" : "插入行内公式";
}

/**
 * @param editor - Canonical document owner.
 * @param request - Only this immutable source can still accept the draft.
 * @param report - Update the tool error without changing the draft.
 * @returns Release the single listener when the task closes or switches targets.
 */
export function observeBlockMath(editor: Editor, request: BlockMathRequest, report: (message: string) => void): () => void {
  let previous: string | undefined;
  /** Check identity and permission only, including when the panel loads asynchronously. */
  function changed(): void {
    const message = !editor.isEditable ? "当前是阅读模式，不能保存公式" : editor.state.doc !== request.doc ? "文档已变化，请关闭后重新打开公式" : "";
    if (previous !== message) { previous = message; report(message); }
  }
  changed();
  editor.on("transaction",changed);
  return () => editor.off("transaction",changed);
}

/** @param editor - Document owner. @param open - Mounted UI callback. @returns Idempotent host release. */
export function registerBlockMathHost(editor: Editor, open: (request: BlockMathRequest) => void): () => void {
  hosts.set(editor, open);
  return () => { if (hosts.get(editor) === open) hosts.delete(editor); };
}

/** @param editor - Document owner. @param display - Insertion mode. @param options - Explicit source or captured destination. @returns Whether a task was opened. */
export function openBlockMath(editor: Editor, display = false, options: BlockMathOpenOptions = {}): boolean {
  const open = hosts.get(editor);
  if (!open || !editor.isEditable || editor.isDestroyed) return false;
  const doc = editor.state.doc, { from, to } = editor.state.pm.selection;
  if (options.position !== undefined && (!Number.isInteger(options.position) || options.position < 0 || options.position >= doc.content.size)) return false;
  const node = options.position === undefined ? undefined : doc.nodeAt(options.position);
  if (options.position !== undefined && (!node || !["inlineMath", "displayMath"].includes(node.type.name))) return false;
  if (!editor.state.schema.nodes[display ? "displayMath" : "inlineMath"]) return false;
  open({ doc, display: node ? node.type.name === "displayMath" : display, latex: node?.attrs.latex ?? "",
    range: node ? { from: options.position!, to: options.position! + node.nodeSize } : options.range ?? { from, to },
    ...(node ? { node } : {}), ...(options.destination ? { destination: options.destination } : {}) });
  return true;
}

/** @param editor - Canonical owner. @param request - Original task. @param latex - Validated draft. @returns Whether one source-bound transaction succeeded. */
export function commitBlockMath(editor: Editor, request: BlockMathRequest, latex: string): boolean {
  if (editor.isDestroyed || !editor.isEditable || editor.state.doc !== request.doc) return false;
  const accepted = request.node
    ? editor.commands.updateBlockMath({ position: request.range.from, expected: request.node, expectedDocument: request.doc, latex })
    : editor.commands.insertBlockMath({ latex, display: request.display, position: request.range, expectedDocument: request.doc,
      ...(request.destination ? { destination: request.destination } : {}) });
  if (accepted) editor.commands.closeHistory();
  return accepted;
}
