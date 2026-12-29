import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useQuireOverlayHost } from "@quirekit/ui/vue";
import { activateChatPhone, watchChatSlot } from "../../session/choices/phone";

/** @returns Mount and panel refs, display mode and the editor's overlay destination. */
export function usePhoneChat() {
  const anchor = ref<HTMLElement>();
  const panel = ref<HTMLElement>();
  const phone = ref(false);
  const visible = ref(false);
  const { target } = useQuireOverlayHost();
  let release: (() => void) | undefined;

  onMounted(() => {
    if (anchor.value) release = watchChatSlot(anchor.value, (compact, shown) => {
      phone.value = compact;
      visible.value = shown;
    });
  });
  onBeforeUnmount(() => release?.());

  watch([visible, target], ([active, destination], _, cleanup) => {
    const surface = panel.value;
    if (!active || !surface || !anchor.value) return;
    const host = typeof destination === "string" ? surface.ownerDocument.querySelector<HTMLElement>(destination) : destination;
    if (host) cleanup(activateChatPhone(anchor.value, surface, host));
  }, { flush: "post" });
  return { anchor, panel, phone, visible, target };
}
