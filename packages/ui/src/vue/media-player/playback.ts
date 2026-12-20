import { onBeforeUnmount, reactive, watch, type ShallowRef } from "vue";
import { createMediaPlayback, initialMediaState } from "../../components/media-player/playback";

/**
 * @param element - Native player keyed by source and kind.
 * @returns Reactive observations and native-backed playback actions.
 */
export function useMediaPlayback(element: ShallowRef<HTMLMediaElement | null>) {
  const state = reactive(initialMediaState());
  const player = createMediaPlayback(next => Object.assign(state, next));
  watch(element, player.attach, { immediate: true, flush: "post" });
  onBeforeUnmount(player.release);
  return { state, ...player };
}
