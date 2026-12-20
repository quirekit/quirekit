import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { QuireKitAnchorItem, AnchorOptions } from '../../components/anchor/types';
import { connectAnchor } from '../../components/anchor/controller';
import { resolveAnchorContainer } from '../../components/anchor/dom';

/**
 * Synchronizes Vue refs with the shared scrolling and fragment controller.
 * @param props - Reactive public options.
 * @param change - Notification when geometry changes the current heading.
 * @returns Current ID and the ordinary-link navigation handler.
 */
export function useAnchor(props: AnchorOptions, change: (id: string) => void) {
  const activeId = ref('');
  let controller: ReturnType<typeof connectAnchor> | undefined;
  onMounted(() => {
    controller = connectAnchor(props, id => { activeId.value = id; change(id); });
    watch(() => [props.items, props.scrollContainer, resolveAnchorContainer(props.scrollContainer), props.offset, props.history],
      () => controller?.update(props), { deep: true, flush: 'post' });
  });
  onBeforeUnmount(() => controller?.destroy());
  /** @param item - Activated original item. @param event - Native click after the consumer's handler. */
  function navigate(item: QuireKitAnchorItem, event: MouseEvent): void {
    controller?.navigate(item, event);
  }
  return { activeId, navigate };
}
