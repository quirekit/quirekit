<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue";
import { QuireIcon, QuireIconButton } from "@quirekit/ui/vue";
import { createMindOverviewNavigation, mindOverviewViewport, projectMindOverview } from "../../ui/navigation/overview";
import type { MindEditorOverviewProps } from "./types";
import { useMindEditorMessages } from "../messages";
import "./styles.css";

const props = defineProps<MindEditorOverviewProps>();
const emit = defineEmits<{ /** Closes only this viewing consumer. */ close: []; /** Active-instance failure. */ error: [reason: unknown] }>();
const { t } = useMindEditorMessages();
const svg = ref<SVGSVGElement>(), overview = shallowRef<ReturnType<typeof projectMindOverview>>();
const unavailable = computed(() => props.state.busy || props.state.composing);
watch([() => props.editor, () => props.state.geometryVersion, unavailable, () => props.state.scale], () => {
  if (unavailable.value) return;
  try { overview.value = projectMindOverview(props.editor.getOverview(),props.state); }
  catch (reason) { emit("error",reason); }
},{immediate:true});
const viewport = computed(() => mindOverviewViewport(overview.value,props.state));
const navigation = createMindOverviewNavigation({
  get svg() { return svg.value; },
  get blocked() { return unavailable.value; },
  get viewport() { return viewport.value; },
  close: () => emit("close"),
  pan(point) {
    try { props.editor.panTo(point); }
    catch (reason) { emit("error",reason); }
  }
});
</script>

<template>
  <aside class="qk-mind-editor__overview" :aria-label="t('overview')" @mousedown.stop @click.stop @contextmenu.stop @keydown.stop>
    <header><strong>{{ t('overview') }}</strong><QuireIconButton inline class="qk-panel-close" :label="t('closeOverview')" @click="emit('close')"><QuireIcon name="close" /></QuireIconButton></header>
    <svg ref="svg" :viewBox="overview?.viewBox ?? '0 0 1 1'" tabindex="0" role="application" :aria-label="t('overviewHint')" :aria-disabled="unavailable"
      @pointerdown.stop="navigation.start" @pointermove.stop="navigation.move" @pointerup.stop="navigation.end" @pointercancel.stop="navigation.cancel" @lostpointercapture="navigation.cancel" @keydown="navigation.key">
      <path :d="overview?.other" class="qk-mind-editor__overview-topics" />
      <path :d="overview?.root" class="qk-mind-editor__overview-root" />
      <rect v-bind="viewport" class="qk-mind-editor__overview-viewport" />
    </svg>
  </aside>
</template>
