import type { Editor } from "@quirekit/core";
import { defaultHorizontalRuleStyle } from "@quirekit/extension-horizontal-rule";
import { captureBlockRule, changeBlockRule } from "./commands";
import type { BlockRuleTarget } from "./types";

/** @param editor - Immutable target and history owner. @returns Retained color commands for the divider picker. */
export function createBlockRuleColor(editor: Editor) {
  let source: BlockRuleTarget | null = null;
  let recent: readonly string[] = [];
  return {
    defaultColor: defaultHorizontalRuleStyle.color,
    /** @param target - Capture a divider before moving focus. @returns Its current color. */
    begin(target: BlockRuleTarget): string {
      source = target;
      return source.node.attrs.color;
    },
    /** @param value - Selected color or reset. @returns Updated recent colors only for accepted edits. */
    commit(value: string | null): readonly string[] {
      const color = value ?? defaultHorizontalRuleStyle.color;
      if (source && changeBlockRule(editor, source, { color })) {
        source = captureBlockRule(editor);
        recent = [color, ...recent.filter(item => item !== color)].slice(0,8);
      }
      return recent;
    }
  };
}
