import { computed, reactive, toRefs, watch, type Ref } from 'vue';
import { createImageTransform, initialImageTransform } from '../../components/image-preview/transform';
import type { PreviewSize } from '../../components/image-preview/types';

/** @param viewport - Live stage dimensions. @returns Reactive controls for the active image. */
export function useImageTransform(viewport: Ref<PreviewSize>) {
  const state = reactive(initialImageTransform());
  const api = createImageTransform(state);
  watch(viewport, api.resize, { immediate: true, flush: 'sync' });
  return { ...api, ...toRefs(state), minimum: computed(api.minimum), fitRatio: computed(api.fitRatio), imageStyle: computed(api.imageStyle) };
}
