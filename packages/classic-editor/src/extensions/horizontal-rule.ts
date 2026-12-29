import type {} from "@quirekit/classic-revision-contract";
import { HorizontalRule } from "@quirekit/extension-horizontal-rule";
import type { ClassicEditorRibbonWidgetContribution } from "../types";
import { createClassicHorizontalRuleToolbar } from "./horizontal-rule/toolbar";

/** Classic-aware Horizontal Rule Node with its existing action and placement. */
export const ClassicEditorHorizontalRule = HorizontalRule.extend({
  /**
   * A rule is a block with no content, inserted and deleted whole; Word keeps the change on the paragraph mark of the
   * paragraph that holds it.
   *
   * @returns Where its marks land.
   */
  addWordRevisionSockets() {
    return { content: { horizontalRule: { landing: "whole", clause: "17.13.5.15" } } };
  },
  /**
   * Creates the Horizontal Rule ribbon control.
   *
   * @returns Horizontal Rule ribbon contribution.
   */
  addRibbonWidgets() {
    return [{
      kind: "ribbon-widget",
      id: "ribbon.rule",
      groupId: "insert-content",
      order: 240,
      toolbar: createClassicHorizontalRuleToolbar
    }] satisfies readonly ClassicEditorRibbonWidgetContribution[];
  }
});
