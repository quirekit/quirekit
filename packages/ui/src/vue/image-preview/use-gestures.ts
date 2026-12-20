import { createPreviewGestures } from '../../components/image-preview/gestures';
import { onBeforeUnmount, ref, type Ref } from 'vue';
import type { PreviewTransform } from '../../components/image-preview/types';

/** @param stage - Pointer capture owner. @param transform - Current image controls. @param navigate - Request adjacent image. @returns Stage event handlers with no document-level listeners. */
export function usePreviewGestures(stage: Ref<HTMLElement | null>, transform: PreviewTransform, navigate: (delta: number) => void) {
  const dragging = ref(false);
  const gestures = createPreviewGestures(stage, transform, navigate, active => { dragging.value = active; });
  onBeforeUnmount(gestures.dispose);
  return { ...gestures, dragging };
}
