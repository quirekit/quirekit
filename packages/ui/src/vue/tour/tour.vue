<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { readTourPosition, type QuireKitTourFinish, type QuireKitTourProps } from '../../components/tour';
import TourStep from './step.vue';

defineOptions({ name: 'QuireTour', inheritAttrs: false });
const props = withDefaults(defineProps<QuireKitTourProps>(), { step: null });
const emit = defineEmits<{
  /** 请求切换步骤；null 表示关闭引导。 */
  'update:step': [step: string | null];
  /** 引导结束及原因。 */
  finish: [reason: QuireKitTourFinish];
}>();

const position = computed(() => readTourPosition(props.steps, props.step));
const shown = ref<string | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined, focused: HTMLElement | null = null;
/** @param id - Requested step. @param previous - Step it replaces. */
function open(id: string | undefined, previous?: string): void {
  clearTimeout(timer);
  shown.value = null;
  if (!id) return;
  if (!previous && document.activeElement instanceof HTMLElement) focused = document.activeElement;
  timer = setTimeout(() => { shown.value = id; }, position.value?.step.delay ?? 0);
}
onMounted(() => {
  open(position.value?.step.id);
  watch(() => position.value?.step.id, open);
});
onBeforeUnmount(() => clearTimeout(timer));

/** @param reason - Why the tour ends; focus returns to where the reader started it. */
function finish(reason: QuireKitTourFinish): void {
  emit('update:step', null);
  emit('finish', reason);
  if (focused?.isConnected) focused.focus({ preventScroll: true });
  focused = null;
}
/** Shows the following step, or ends the tour after the last one. */
function advance(): void {
  const next = position.value?.next;
  if (next) emit('update:step', next); else finish('completed');
}
/** Goes back one step when what this step explains was closed, such as a cancelled dialog. */
function lost(): void {
  const previous = position.value && props.steps[position.value.index - 1];
  if (previous?.target()) emit('update:step', previous.id); else finish('missing');
}
</script>

<template>
  <TourStep v-if="position && shown === position.step.id" :key="shown" :position="position"
    @advance="advance" @back="emit('update:step', position.back)" @lost="lost" @finish="finish" />
</template>
