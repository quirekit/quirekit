import { computed, nextTick, shallowRef, watch, type Ref } from "vue";
import { hiddenClassicFontCatalog, observeClassicLocalFonts } from "./session";

/**
 * Defers permission checks to the first open and keeps the full catalog out of collapsed fields.
 * @param owner - Current Classic document, including iframe mounts.
 * @param open - Whether any corresponding font list is visible.
 * @returns Visible catalog and explicit permission action.
 */
export function useLocalFonts(owner: () => Document, open: Readonly<Ref<boolean>>) {
  const session = shallowRef<ReturnType<typeof observeClassicLocalFonts>>();
  const visible = shallowRef(hiddenClassicFontCatalog);
  watch(owner, (document, _old, cleanup) => {
    const current = observeClassicLocalFonts(document, value => { visible.value = value; });
    session.value = current;
    cleanup(() => {
      session.value = undefined;
      current.dispose();
      visible.value = hiddenClassicFontCatalog;
    });
  }, { immediate: true });
  const localFirst = shallowRef(false);
  watch([open, session], () => {
    if (open.value) void session.value?.start();
    else localFirst.value = false;
  }, { immediate: true });
  const catalog = computed(() => open.value ? visible.value : hiddenClassicFontCatalog);

  /**
   * Permission is a picker action, not a formatting selection. Restore the same
   * popup after the combobox closes it, never when a late browser result arrives.
   * @param expanded - Visibility owned by the field that received the activation.
   */
  function request(expanded?: Ref<boolean>): void {
    const active = session.value;
    if (!active) return;
    void active.request();
    if (expanded) void nextTick(() => {
      if (session.value !== active) return;
      localFirst.value = true;
      expanded.value = true;
    });
  }
  return { catalog, request, localFirst };
}
