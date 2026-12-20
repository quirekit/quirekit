import { useMenuContext, type UseMenuContext } from "@ark-ui/vue/menu";
import { watch, type ComponentPublicInstance, type Ref } from "vue";
import { registerSubmenuPointer } from "../../../components/menu/surface/pointer";

/**
 * Register only while the lazy trigger belongs to a mounted menu.
 * @param trigger - Rendered Ark trigger.
 * @param child - Public controls for the nested menu.
 */
export function useSubmenuPointer(trigger: Ref<ComponentPublicInstance | HTMLElement | undefined>, child: UseMenuContext): void {
  const parent = useMenuContext();
  watch(trigger, (instance, _, cleanup) => {
    const row = instance && ("$el" in instance ? instance.$el as HTMLElement : instance);
    if (!row) return;
    const route = registerSubmenuPointer(row, {
      get parent() { return parent.value; },
      get child() { return child.value; }
    });
    if (!route) return;
    const stop = watch(() => child.value.open, route.sync);
    cleanup(() => {
      stop();
      route.dispose();
    });
  }, { flush: "post" });
}
