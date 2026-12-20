import { nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from "vue";
import { createEmojiNavigation } from "../../components/emoji-picker/navigation/controller";
import type { EmojiScrollHandle } from "../../components/emoji-picker/navigation/types";

/**
 * Keeps category navigation and one native scrolling viewport in sync.
 * @param area - Public ScrollArea handle.
 * @param content - Owned content element, observed for layout changes.
 * @param keys - Current section identities, empty during search.
 * @returns Active category, section registration, scrolling and layout refresh.
 */
export function useEmojiNavigation(area: Ref<EmojiScrollHandle | undefined>, content: Ref<HTMLElement | undefined>, keys: () => readonly string[]) {
  const active = ref<string>();
  const navigation = createEmojiNavigation(() => area.value, () => content.value, keys, next => { active.value = next; });
  onMounted(navigation.mount);
  watch(keys, () => { void nextTick(navigation.refresh); }, { flush: "post" });
  onBeforeUnmount(navigation.destroy);
  return { ...navigation, active };
}
