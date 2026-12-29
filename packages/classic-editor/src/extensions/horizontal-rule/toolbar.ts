import { computed, markRaw } from "vue";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import type { ClassicEditorToolbarContribution, ClassicEditorToolbarContributionState } from "@classic/types";
import { classicRuleTrigger } from "./controls";
import Gallery from "./gallery.vue";

/**
 * Declares the horizontal-rule trigger while retaining the domain preset body.
 * @param state - Reactive host context.
 * @returns Public disclosure and the Word-neutral rule gallery.
 */
export function createClassicHorizontalRuleToolbar(state: ClassicEditorToolbarContributionState): ClassicEditorToolbarContribution {
  return {
    items: computed<readonly QuireKitToolbarEntry[]>(() => [classicRuleTrigger(state.context.locale, state.context.editor)]), context: state, renderers: { gallery: markRaw(Gallery) }
  };
}
