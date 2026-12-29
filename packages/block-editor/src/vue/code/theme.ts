import { computed, watch, type ComputedRef } from "vue";
import { defaultTheme, type QuireKitTheme } from "@quirekit/ui";
import { useQuireKitTheme } from "@quirekit/ui/vue";
import { blockCodeTheme, projectBlockCodeTheme } from "../../code/theme";
import type { BlockCodeDisplay, BlockCodeSurface } from "../../code/types";

/**
 * Projects a local theme onto the retained document root without recreating its editable source.
 * @param surface - Document-owned code DOM and controls.
 * @param scheme - Reads only the persistent theme setting, never the source or selection.
 * @returns Logical theme for header controls and their portalled menus/tooltips.
 */
export function useBlockCodeTheme(surface: BlockCodeSurface, scheme: () => BlockCodeDisplay["theme"]): ComputedRef<QuireKitTheme> {
  const inherited = useQuireKitTheme();
  const theme = computed(() => blockCodeTheme(inherited?.value ?? defaultTheme, scheme()));
  watch(() => scheme() === "auto" ? undefined : theme.value, (value, _, cleanup) => {
    const clear = projectBlockCodeTheme(surface, value);
    if (clear) cleanup(clear);
  }, { immediate: true, flush: "sync" });
  return theme;
}
