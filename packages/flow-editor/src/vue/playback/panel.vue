<script setup lang="ts">
import { flowPresentation } from "../../ui/playback/controls";
import { computed, ref, watch } from "vue";
import { QuirePagination, QuireButton, QuireIcon, QuireIconButton, QuireMenu, QuireSelect } from "@quirekit/ui/vue";
import type { FlowchartPlaybackStep, FlowchartPlaybackTrace } from "@quirekit/flowchart";
import { useFlowMessages } from "../messages";
import Controls from "./controls.vue";
import Compose from "./compose.vue";
import { acceptFlowPlaybackStep, flowPlaybackPage, flowPlaybackPageSize, flowPlaybackPanel, flowPlaybackStepMenu, moveFlowPlaybackStep } from "../../ui/playback/panel";
import type { PlaybackPanelProps } from "../../ui/playback/types";
import "./styles.css";

const props = defineProps<PlaybackPanelProps>(), emit = defineEmits<{ close: []; start: []; edit: [trace: FlowchartPlaybackTrace]; snapshot: []; error: [error: unknown] }>();
const { t, locale } = useFlowMessages(), composing = ref(false), editing = ref<FlowchartPlaybackStep>(), page = ref(0);
let draftRun = -1, draftTrace: FlowchartPlaybackTrace | undefined;
const active = computed(() => !!props.state?.active), live = computed(() => props.state?.mode === "live");
const panel = computed(() => flowPlaybackPanel(props.state, locale.value));
const pagination = computed(() => flowPlaybackPage(props.trace, page.value));
watch(() => pagination.value.page, value => { page.value = value; });
watch(() => props.state?.runId, () => { page.value = 0; if (props.state?.active) composing.value = false; });
/** @param value - User-selected presentation. Updates only the session-local plan. */
function presentation(value: string | undefined): void { const next = flowPresentation(props.trace,value); if (next) emit("edit", next); }
/** @param step - Existing event, absent for an additional step. Opens a detached plan editor after releasing playback ownership. */
function compose(step?: FlowchartPlaybackStep): void {
  if (live.value) return; emit("edit", props.trace); draftRun = props.editor.playback.getState().runId; draftTrace = props.trace; editing.value = step; composing.value = true;
}
/** @param step - Captured user event. Validates all IDs before accepting a session-local plan. */
async function apply(step: FlowchartPlaybackStep): Promise<void> {
  if (!draftTrace) return;
  try {
    const next = await acceptFlowPlaybackStep(props.editor, draftTrace, draftRun, () => props.trace, step, !!editing.value);
    emit("edit", next); composing.value = false;
  } catch (error) { emit("error", error); }
}
/** @param step - Requested prefix endpoint. Shows its exact cumulative states without selecting or moving source objects. */
function seek(step: FlowchartPlaybackStep): void {
  try { const p = props.editor.playback; if (!active.value) p.load(props.trace); p.seek(props.trace.steps.findIndex(item => item.id === step.id) + 1); }
  catch (error) { emit("error", error); }
}
/** @param step - Captured event. @param value - Public Menu action; stale event objects cannot edit a replacement plan. */
function select(step: FlowchartPlaybackStep, value: string): void {
  if (!props.trace.steps.includes(step) || live.value || props.presentationOnly) return;
  if (value === "edit") { compose(step); return; }
  const next = moveFlowPlaybackStep(props.trace, step, value);
  if (next) emit("edit", next);
}
</script>
<template>
  <aside class="qk-flow-playback" :aria-label="t('流程演示')">
    <div class="qk-flow-playback__heading"><h2>{{ trace.title || t('流程演示') }}</h2><QuireIconButton inline class="qk-panel-close" v-if="!presentationOnly" :label="t('退出演示')" @click="emit('close')"><QuireIcon name="close" :size="16" /></QuireIconButton></div>
    <Controls :editor="editor" :state="state" :trace="trace" @start="emit('start')" @error="emit('error', $event)" />
    <div class="qk-flow-playback__scroll">
      <div v-if="!presentationOnly && !live" class="qk-flow-playback__presentation"><span>{{ t('表现方式') }}</span><QuireSelect :model-value="trace.presentation ?? 'status'" :items="panel.presentations" :label="t('表现方式')" width="128px" size="sm" @update:model-value="presentation" /></div>
      <div class="qk-flow-playback__progress"><span>{{ panel.status }}</span><span>{{ t('{index} / {count} 步', { index: state?.index ?? 0, count: active ? state?.count ?? 0 : trace.steps.length }) }}</span></div>
      <div class="qk-flow-playback__explanation" aria-live="polite" aria-atomic="true">
        <h3>{{ state?.current?.title ?? t('选择步骤，开始演示') }}</h3>
        <p v-if="state?.current?.description">{{ state.current.description }}</p>
        <p v-else-if="live">{{ t('新的执行事件到达后，会依次显示节点与连线状态。') }}</p>
      </div>
      <ul v-if="trace.presentation !== 'motion'" class="qk-flow-playback__legend" :aria-label="t('运行状态图例')"><li v-for="item in panel.legend" :key="item.state" :data-state="item.state"><QuireIcon :name="item.icon" :size="12" /><span>{{ item.label }}</span></li></ul>
      <p v-if="state?.reducedMotion" class="qk-flow-playback__helper">{{ t('已按系统偏好减少动效，状态与步骤仍可查看。') }}</p>
      <div class="qk-flow-playback__list-heading"><h3>{{ t('演示步骤') }}</h3>
        <QuireButton v-if="live" size="xs" variant="ghost" @click="emit('snapshot')">{{ t('查看执行记录') }}</QuireButton>
        <QuireButton v-else-if="!presentationOnly && !composing" size="xs" variant="outline" :disabled="editorState.composing" @click="compose()">{{ t('新增步骤') }}</QuireButton>
      </div>
      <Compose v-if="composing" :key="editing?.id ?? 'new'" :editor="editor" :existing="editing" :selected-count="editorState.selectedIds.length" @apply="apply" @close="composing = false" @error="emit('error', $event)" />
      <p v-if="!trace.steps.length && !composing" class="qk-flow-playback__helper">{{ t(live ? '执行记录可按需打开；播放控制始终使用最新事件。' : '选择图形或连线，新增步骤并选择动效。多个目标可同时播放。') }}</p>
      <ol v-if="!composing" class="qk-flow-playback__steps">
        <li v-for="{ step, index } in pagination.rows" :key="step.id" :data-current="state?.current?.id === step.id ? '' : undefined">
          <QuireButton class="qk-flow-playback__step" size="sm" variant="ghost" :aria-label="`${index + 1} ${step.title}`" :aria-current="state?.current?.id === step.id ? 'step' : undefined" @click="seek(step)"><span class="qk-flow-playback__step-content"><span class="qk-flow-playback__step-number">{{ index + 1 }}</span><span class="qk-flow-playback__step-title">{{ step.title }}</span></span></QuireButton>
          <div v-if="!presentationOnly && !live" class="qk-flow-playback__step-actions">
            <QuireMenu :items="flowPlaybackStepMenu(trace, step, locale)" :aria-label="t('步骤操作')" placement="bottom-end" @select="select(step, $event)"><template #trigger><QuireIconButton :label="t('步骤操作：{title}', { title: step.title })" size="xs" variant="ghost"><QuireIcon name="moreHorizontal" :size="16" /></QuireIconButton></template></QuireMenu>
          </div>
        </li>
      </ol>
      <div v-if="pagination.count > 1" class="qk-flow-playback__pagination">
        <QuirePagination size="xs" :count="trace.steps.length" :page-size="flowPlaybackPageSize" :page="page + 1" @page-change="page = $event.page - 1"
        :layout="['previous', 'compact', 'next']"
        :previous-label="t('上一页步骤')" :next-label="t('下一页步骤')" />
      </div>
      <p v-if="!presentationOnly && !live" class="qk-flow-playback__helper">{{ t('演示步骤仅在当前会话保留，图形源文件不会自动保存编排。') }}</p>
    </div>
  </aside>
</template>
