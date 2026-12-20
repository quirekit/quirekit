import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { createMessageListScroll } from '../../../components/chat/message-list/scroll';
import type { MessageListScrollController, MessageListScrollOptions } from './types';

/** Own conversation follow/reading policy without replacing Ark's scroll interaction.
 * @param options - Viewport, content and host identity sources.
 * @returns Reactive following state, DOM registry and explicit positioning commands.
 */
export function useMessageListScroll(options: MessageListScrollOptions): MessageListScrollController {
  const following = ref(true);
  const latestBelow = ref(false);
  const scroll = createMessageListScroll({
    viewport: options.viewport,
    keys: options.keys,
    onFollowingChange: value => { following.value = value; options.onFollowingChange(value); },
    onLatestBelowChange: value => { latestBelow.value = value; }
  });
  onMounted(() => scroll.mount(options.content.value));
  watch(() => [...options.keys()], () => scroll.update(), { flush: 'post' });
  watch(options.session, () => scroll.update(true), { flush: 'post' });
  onBeforeUnmount(() => { scroll.dispose(); scroll.nodes.clear(); });
  return { following, latestBelow, ...scroll };
}
