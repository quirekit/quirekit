import { EditorSelection, type EditorState, type TransactionSpec } from "@quirekit/cm-state";
import { syntaxTree } from "@quirekit/cm-language";
import type { SyntaxNode } from "@lezer/common";
import { setCodeLanguage } from "@quirekit/msfe-code-block";
import { readCodeLanguages } from "@quirekit/msfe-core";
import { textDiagramLanguage } from "@quirekit/text-diagram";
import { proseInput } from "../paragraph";

/**
 * Enter in a fenced block that has no language and only one line: an empty line
 * stays as it is, since typing the fence already opened that line, and a known
 * language name moves into the fence, as `` ```js `` then Enter does in other
 * editors.
 * @param state - Source-owned input draft.
 * @returns The edit or an explicit no-op, or null for native Enter.
 */
export function enterNewFence(state: EditorState): TransactionSpec | null {
  const { main } = state.selection;
  if (!proseInput(state) || state.selection.ranges.length !== 1 || !main.empty) return null;
  let block: SyntaxNode | null = syntaxTree(state).resolveInner(main.head, -1);
  while (block && block.name !== "FencedCode") block = block.parent;
  const [open, close] = block?.getChildren("CodeMark") ?? [];
  if (!block || !open || !close || block.getChild("CodeInfo")) return null;
  const opening = state.doc.lineAt(open.from), body = state.doc.lineAt(main.head);
  if (body.number !== opening.number + 1 || state.doc.lineAt(close.from).number !== body.number + 1 || main.head !== body.to) return null;
  const prefix = state.sliceDoc(opening.from, open.from), text = state.sliceDoc(body.from + Math.min(prefix.length, body.length), body.to);
  if (!/\S/u.test(text)) return {};
  const language = text.trim(), name = language.toLowerCase();
  // Rendered diagrams use their own editor. Ordinary names must match this document's catalog exactly.
  if (textDiagramLanguage(name) || (name !== "text" && name !== "plain" && !readCodeLanguages(state)?.resolve(name))) return null;
  // Use the fenced-code codec, including its identifier rules and the opening marker's indentation.
  const write = setCodeLanguage(language)(state)?.changes;
  if (!write) return null;
  const start = body.to - text.length;
  return { changes: [write, { from: start, to: body.to }],
    selection: EditorSelection.cursor(start + language.length), scrollIntoView: true, userEvent: "input" };
}
