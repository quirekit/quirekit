import { computed, onBeforeUnmount, ref } from "vue";
import type { QuireKitChatRichInputProps } from "../../../components/chat/rich-input/types";
import { createChatInputCandidates } from "../../../components/chat/rich-input/candidates";

/**
 * @param resolve - Feature-owned candidates.
 * @param onError - Latest request failure.
 * @returns Reactive candidate list and commands.
 */
export function useChatInputCandidates(resolve: QuireKitChatRichInputProps["resolveCandidates"], onError: (error: unknown) => void) {
  const version = ref(0);
  const controller = createChatInputCandidates(resolve, onError, () => { version.value++; });
  const current = computed(() => { void version.value; return controller.snapshot(); });
  onBeforeUnmount(controller.clear);
  return { ...controller, query: computed(() => current.value.query), items: computed(() => current.value.items),
    activeIndex: computed(() => current.value.activeIndex), active: computed(() => current.value.active), loading: computed(() => current.value.loading) };
}
