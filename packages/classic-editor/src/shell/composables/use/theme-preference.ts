import { onScopeDispose, ref, watch, type Ref } from "vue";
import { classicAppearance, watchClassicAppearance } from "../../product/switches";
import type { ClassicEditorShellModel } from "../../types";

/**
 * @param model - Mounted shell and its public update lifecycle.
 * @returns Selected appearance and a validated selection command.
 */
export function useClassicThemePreference(model: Ref<ClassicEditorShellModel>) {
  const preference = ref<string>(model.value.theme.scheme);
  let session: ReturnType<typeof watchClassicAppearance> | undefined;
  watch(() => model.value.context?.instance, instance => {
    session?.dispose();
    const owner = instance?.root?.ownerDocument.defaultView;
    session = owner && instance ? watchClassicAppearance(owner, preference.value, (value, dark) => {
      preference.value = value;
      const theme = classicAppearance(model.value.theme, value, dark);
      if (theme !== model.value.theme) instance.update({ theme });
    }) : undefined;
  }, { immediate: true, flush: "post" });
  onScopeDispose(() => session?.dispose());
  return { preference, select: (value: string | undefined) => session?.select(value) };
}
