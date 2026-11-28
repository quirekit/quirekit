import { defineComponent, h } from "vue";
import { QuireProseSource } from "@quirekit/ui/vue";
import type { MarkdownComponents } from "../types";

/** A readable code fence with the usual copy and collapse controls. */
const ExpandedSource = defineComponent({
  name: "MarkdownExpandedSource",
  inheritAttrs: false,
  /** @param _props - No declared props; code, language and metadata arrive as attributes. @param context - Attributes and slots. @returns Render function. */
  setup(_props, { attrs, slots }) {
    return () => h(QuireProseSource, { ...attrs, defaultCollapsed: false }, slots);
  },
});

/** Show code as part of the answer or document from the first streamed line. */
export const expandedCodeComponents: MarkdownComponents = Object.freeze({ pre: ExpandedSource });
