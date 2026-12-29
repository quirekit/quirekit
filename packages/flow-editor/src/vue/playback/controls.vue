<script setup lang="ts">
import { computed } from "vue";
import { QuireSelect, QuireSlider, QuireToolbar } from "@quirekit/ui/vue";
import { runFlowPlayback, flowPlaybackAdvancing, flowPlaybackControls, flowPlaybackRates as rates } from "../../ui/playback/controls";
import { useFlowMessages } from "../messages";
import type { PlaybackControlsProps } from "../../ui/playback/types";

const props = defineProps<PlaybackControlsProps>(), emit = defineEmits<{ start: []; error: [error: unknown] }>();
const { t, locale } = useFlowMessages();
const advancing = computed(() => flowPlaybackAdvancing(props.state));
const count = computed(() => props.state?.active ? props.state.count : props.trace.steps.length);
const progress = computed(() => { if (!props.state?.current) return [0]; return [Math.round(props.editor.playback.getProgress() * 100)]; });
const items = computed(() => flowPlaybackControls(props.state, count.value, locale.value));
/** @param value - Neutral playback intent. */
function execute(value: string): void {
  try {
    runFlowPlayback(props,value,() => emit("start"));
  } catch (error) { emit("error", error); }
}
/** @param rate - Shared Select's string value. */
function setRate(rate: string | undefined): void { if (rate) try { props.editor.playback.setRate(Number(rate)); } catch (error) { emit("error", error); } }
/** @param values - Public single-thumb slider position. Applies a paused, constant-cost current-step preview. */
function setProgress(values: number[] | undefined): void { if (values?.[0] !== undefined) try { props.editor.playback.seekProgress(values[0] / 100); } catch (error) { emit("error", error); } }
</script>
<template>
  <div class="qk-flow-playback__controls">
    <QuireToolbar :label="t('演示播放控制')" :items="items" preserve-focus @execute="execute($event.value)" />
    <QuireSelect :model-value="String(state?.rate ?? 1)" :items="rates" :label="t('播放倍速')" width="76px" size="sm" placement="bottom-end" @update:model-value="setRate" />
  </div>
  <div v-if="state?.current?.effects?.length && !advancing" class="qk-flow-playback__seek"><QuireSlider :label="t('步骤内预览')" :model-value="progress" unit="%" @update:model-value="setProgress" /></div>
</template>
