<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowReactive, watch } from "vue";
import { QuireButton, QuireField, QuireIcon, QuireIconButton, QuireInput, QuireSelect, QuireTextarea } from "@quirekit/ui/vue";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import type { FlowchartPlaybackStep } from "@quirekit/flowchart";
import { useFlowMessages } from "../messages";
import type { PlaybackAnimation, PlaybackCueGroup } from "../../ui/playback/types";
import { appendFlowCapture, applyFlowCapture, captureFlowTargets, flowPlaybackDraft, flowPlaybackDraftControls } from "../../ui/playback/draft";
import Preview from "./preview.vue";
const props = defineProps<{ editor: FlowchartEditor; selectedCount: number; existing?: FlowchartPlaybackStep | undefined }>();
const emit = defineEmits<{ apply: [step: FlowchartPlaybackStep]; close: []; error: [error: unknown] }>();
const { t, locale } = useFlowMessages();
const draft = shallowReactive(flowPlaybackDraft(props.existing)), form = ref<HTMLElement>();
const controls = computed(() => flowPlaybackDraftControls(draft, locale.value));
watch(() => draft.duration, value => { if (Number(draft.delay) > Number(value) - 100) draft.delay = "0"; });
/** @param value - Selected preset, constrained by the available effects. */
function setEffect(value: string | undefined): void {
  if (controls.value.effects.some(item => item.value === value)) draft.effect = value as PlaybackAnimation;
}
/** @param value - Explicit common state selected by the user. */
function setState(value: string | undefined): void {
  const selected = controls.value.choices.find(item => item.value === value);
  if (selected) { draft.state = selected.value; draft.stateEdited = true; }
}
/** @param initial - Whether to initialize default title, effect and duration. */
function capture(initial = false): void {
  try { Object.assign(draft, captureFlowTargets(draft, props.editor, locale.value, initial)); }
  catch (error) { emit("error", error); }
}
/** Adds one explicit action group and releases its captured selection. */
function append(): void {
  try { Object.assign(draft, appendFlowCapture(draft)); } catch (error) { emit("error", error); }
}
/** @param group - Exact authoring summary. Removes only its effects, then focuses a usable capture action or the title field. */
function remove(group: PlaybackCueGroup): void {
  draft.queued = draft.queued?.filter(effect => !group.effects.includes(effect));
  void nextTick(() => (form.value?.querySelector<HTMLButtonElement>("[data-flow-cue-capture]:not(:disabled)") ?? form.value?.querySelector<HTMLInputElement>("input"))?.focus());
}
/** Emits one explicit event; captured target identities never come from a later selection. */
function apply(): void {
  if (!controls.value.canSubmit) return;
  try { emit("apply", applyFlowCapture(draft)); } catch (error) { emit("error", error); }
}
if (!props.existing) capture(true);
onMounted(() => form.value?.scrollIntoView({ block: "start", inline: "nearest" }));
</script>
<template>
  <form ref="form" class="qk-flow-playback__compose" @submit.prevent="apply">
    <QuireField :label="t('步骤标题')" width="100%"><template #default="{ controlProps }"><QuireInput v-bind="controlProps" v-model="draft.title" width="100%" :maxlength="10000" /></template></QuireField>
    <QuireField :label="t('步骤说明')" width="100%"><template #default="{ controlProps }"><QuireTextarea v-bind="controlProps" v-model="draft.description" :rows="2" :maxlength="10000" width="100%" /></template></QuireField>
    <div v-if="controls.groups.length" class="qk-flow-playback__effect-groups"><strong>{{ t('已添加 {count} 个动效', { count: draft.queued?.length ?? 0 }) }}</strong><ul>
      <li v-for="group in controls.groups" :key="group.key"><Preview :value="group.preset" /><span class="qk-flow-playback__effect-summary"><span>{{ group.label }}</span><small>{{ group.summary }}</small></span><QuireIconButton :label="t('移除动效：{name}', { name: group.label })" variant="ghost" size="xs" @click="remove(group)"><QuireIcon name="close" :size="12" /></QuireIconButton></li>
    </ul></div>
    <QuireField :label="t('动效')" width="100%"><template #default="{ controlProps }"><QuireSelect v-bind="controlProps" :model-value="draft.effect" :items="controls.effects" :label="t('动效')" width="100%" @update:model-value="setEffect"><template #item="{ item }"><span class="qk-flow-playback__effect-option"><Preview :value="item.value" /><span>{{ item.label }}</span></span></template></QuireSelect></template></QuireField>
    <div v-if="controls.along" class="qk-flow-playback__fields">
      <QuireField :label="t('流动方向')" width="100%"><template #default="{ controlProps }"><QuireSelect v-bind="controlProps" v-model="draft.direction" :items="controls.directions" :label="t('流动方向')" width="100%" /></template></QuireField>
      <QuireField v-if="controls.continuous" :label="t('流动速度')" width="100%"><template #default="{ controlProps }"><QuireSelect v-bind="controlProps" v-model="draft.speed" :items="controls.speeds" :label="t('流动速度')" width="100%" /></template></QuireField>
    </div>
    <p v-if="controls.along" class="qk-flow-playback__helper">{{ t('应用于已捕获的 {count} 条连线。', { count: draft.edges.length }) }}<template v-if="controls.continuous"> {{ t('循环流动，直到这一阶段结束。') }}</template></p>
    <div class="qk-flow-playback__fields">
      <QuireField :label="t('目标状态')" width="100%"><template #default="{ controlProps }"><QuireSelect v-bind="controlProps" :model-value="draft.state" :items="controls.choices" width="100%" :label="t('目标状态')" @update:model-value="setState" /></template></QuireField>
      <QuireField :label="t('步骤时长')" width="100%"><template #default="{ controlProps }"><QuireSelect v-bind="controlProps" v-model="draft.duration" :items="controls.durations" width="100%" :label="t('步骤时长')" /></template></QuireField>
    </div>
    <QuireField v-if="draft.effect !== 'existing' && draft.effect !== 'none'" :label="t('开始时间')" width="100%"><template #default="{ controlProps }"><QuireSelect v-bind="controlProps" v-model="draft.delay" :items="controls.delays" :label="t('开始时间')" width="100%" /></template></QuireField>
    <div class="qk-flow-playback__capture">
      <QuireButton data-flow-cue-capture size="sm" variant="outline" :disabled="!selectedCount" @click="capture()">{{ t('使用当前选择') }}</QuireButton>
      <span>{{ t('已捕获 {count} 个目标', { count: draft.targets.length }) }}</span>
    </div>
    <div class="qk-flow-playback__form-actions"><QuireButton size="sm" variant="ghost" @click="emit('close')">{{ t('取消') }}</QuireButton><QuireButton data-flow-cue-add size="sm" variant="outline" :disabled="!draft.targets.length" @click="append">{{ t('追加动效') }}</QuireButton><QuireButton type="submit" size="sm" :disabled="!controls.canSubmit">{{ t(existing ? '保存步骤' : '添加步骤') }}</QuireButton></div>
  </form>
</template>
