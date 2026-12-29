import { computed, type ComputedRef, type Ref } from "vue";
import type { Node as PMNode } from "@quirekit/pm";
import { classicBlockMark } from "../../../runtime/block-interaction/presentation";
import type { ClassicEditorBlockPresentation } from "@classic/types";
import type { ClassicEditorShellModel } from "../../types";
import { useClassicEditorShellContributions } from "../../composables/use/shell-contributions";

/**
 * Keyed on the block node, so pointer samples within one block do not re-read registries.
 * @param model - Live shell context.
 * @param node - Hovered block.
 * @returns Handle mark and the empty-paragraph insert affordance.
 */
export function useBlockPresentation(
  model: Ref<ClassicEditorShellModel>,
  node: Readonly<Ref<PMNode | undefined>>
): ComputedRef<(ClassicEditorBlockPresentation & { readonly empty: boolean }) | null> {
  const { select } = useClassicEditorShellContributions(model);
  return computed(() => {
    const context = model.value.context, current = node.value;
    if (!context || !current) return null;
    let mark: ClassicEditorBlockPresentation | null = null;
    for (const owner of select("block-presentation")) if ((mark = owner.resolve(current, context))) break;
    return classicBlockMark(current, mark);
  });
}
