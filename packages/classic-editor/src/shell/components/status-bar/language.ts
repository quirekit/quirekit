import { BlockSelection, isTextSelection } from "@quirekit/core";
import type { ClassicEditorRenderContext, ClassicEditorUiSemanticSnapshot } from "../../../types";
import {
  classicEditorStatusTargetKey,
  type ResolvedClassicEditorTargetStatus
} from "./types";
import { formatClassicEditorSemanticStatus } from "./format";
import { readClassicEditorStatusTarget } from "./parse";
import { formatClassicEditorSelection, summarizeClassicEditorSelection } from "./selection";

export { readClassicEditorStatusTarget } from "./parse";

/**
 * Resolves the target-aware status from controller facts, or else from the selection itself.
 *
 * @param context - Mounted product context.
 * @returns Localized target status and its semantic source.
 */
export function resolveClassicEditorTargetStatus(
  context: ClassicEditorRenderContext
): ResolvedClassicEditorTargetStatus {
  const selection = context.editor.state.pm.selection;
  const semantic = context.ui.state.semantic;
  const blocks = selection instanceof BlockSelection;
  const target = blocks ? null : readClassicEditorStatusTarget(
    semantic.values[classicEditorStatusTargetKey]
  );
  if (target !== null) {
    return {
      kind: target.kind,
      text: formatClassicEditorSemanticStatus(context, target),
      source: "semantic"
    };
  }

  const text = isTextSelection(selection);
  const range = text ? resolveTextRange(semantic, selection.from, selection.to, selection.empty) : null;
  const summary = range === null ? summarizeClassicEditorSelection(selection)
    : { kind: range.empty ? "caret" as const : "text" as const, count: range.to - range.from };
  return {
    kind: summary.kind,
    text: formatClassicEditorSelection(context.locale, summary),
    source: blocks ? "block-selection" : text ? "text-selection" : "object-selection"
  };
}

/**
 * Uses a semantic range only while its shape agrees with a proven TextSelection.
 *
 * @param semantic - Controller snapshot preferred by product surfaces.
 * @param from - Current Core selection start.
 * @param to - Current Core selection end.
 * @param empty - Current Core selection emptiness.
 * @returns Safe text range used for status language.
 */
function resolveTextRange(
  semantic: ClassicEditorUiSemanticSnapshot,
  from: number,
  to: number,
  empty: boolean
): Readonly<{ from: number; to: number; empty: boolean }> {
  const range = semantic.selection;
  return range !== null && range.empty === (range.from === range.to)
    ? range
    : { from, to, empty };
}
