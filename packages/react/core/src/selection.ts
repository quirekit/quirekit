import { useCallback, useMemo, useSyncExternalStore } from "react";
import { readEffectiveDirectEmphasisState } from "@quirekit/extension-text-style";
import { isUnderlineActive } from "@quirekit/extension-underline";
import { textTools } from "@quirekit/editor-ui-react";
import type { Editor } from "@quirekit/core";

/**
 * Read a stable projection after accepted transactions and clear it when the host disposes the editor.
 * @param editor - Current instance, or null while opening.
 * @param select - Pure bounded projection.
 * @param equal - Optional structural comparison.
 * @returns Latest distinct selection or undefined before mount.
 */
export function useEditorState<Value>(editor: Editor | null, select: (instance: Editor) => Value, equal: (a: Value, b: Value) => boolean = Object.is) {
  const read = useMemo(() => {
    let last: { state: Editor["state"]; value: Value } | undefined;
    return () => {
      if (!editor || editor.isDestroyed) {
        last = undefined;
        return undefined;
      }
      if (last?.state === editor.state) return last.value;
      const next = select(editor);
      last = { state: editor.state, value: last && equal(last.value, next) ? last.value : next };
      return last.value;
    };
  }, [editor, select, equal]);
  const subscribe = useCallback((changed: () => void) => {
    if (!editor || editor.isDestroyed) return () => {};
    editor.on("transaction", changed);
    editor.on("destroy", changed);
    return () => {
      editor.off("transaction", changed);
      editor.off("destroy", changed);
    };
  }, [editor]);
  return useSyncExternalStore(subscribe, read, () => undefined);
}

/** @param editor - Current document. @returns Only the flags consumed by the visible toolbar. */
export function formatting(editor: Editor) {
  const emphasis = (field: "bold" | "italic") => {
    const effective = editor.state.schema.marks.textStyle && readEffectiveDirectEmphasisState(editor.state, field);
    return effective === null ? "mixed" as const : effective ?? editor.isActive(field);
  };
  return { canUndo: editor.can().undo?.() ?? false, canRedo: editor.can().redo?.() ?? false,
    bold: emphasis("bold"), italic: emphasis("italic"), strike: editor.isActive("strike"),
    underline: !!editor.state.schema.marks.underline && isUnderlineActive(editor.state.pm),
    superscript: !!editor.state.schema.marks.superscript && editor.isActive("superscript"),
    subscript: !!editor.state.schema.marks.subscript && editor.isActive("subscript") };
}

/** @param a - Previous projection. @param b - Next projection. @returns True for unchanged controls. */
export function sameFormatting(a: ReturnType<typeof formatting>, b: ReturnType<typeof formatting>) {
  return a.canUndo === b.canUndo && a.canRedo === b.canRedo && textTools.every(({value}) => a[value] === b[value]);
}
