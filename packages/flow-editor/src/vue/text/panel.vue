<script setup lang="ts">
import { computed, shallowRef } from "vue";
import { QuireButton, QuireColorPicker, QuireDialogContent, QuireField, QuireIcon, QuireInput, QuireInputNumber, QuireTextarea, QuireToggleGroup } from "@quirekit/ui/vue";
import { bindFlowTextDraft, createFlowTextDraft, flowTextControls } from "../../ui/text/draft";
import type { FlowchartTextSpan } from "@quirekit/flowchart";
import { flowCaptionStyle, flowRunStyle, flowTextPreview } from "../../ui/formatting/text";
import { useFlowMessages } from "../messages";
import type { FlowTextRequest } from "../../ui/text/types";
import "./panel.css";

const props = defineProps<{ /** Captured owner and node. */ request: FlowTextRequest; /** Atomic source confirmation. */ apply: (text: string, spans: readonly FlowchartTextSpan[]) => void }>();
const emit = defineEmits<{ close: [] }>(), { t, failure, locale } = useFlowMessages();
const draft = shallowRef(createFlowTextDraft(props.request.node));
const actions = bindFlowTextDraft(draft.value, value => { draft.value = value; });
const controls = computed(() => flowTextControls(draft.value, locale.value));
const preview = computed(() => flowTextPreview(draft.value.node));
/** @param event - Native caption textarea event. */
function capture(event: Event): void { actions.capture(event.target as HTMLTextAreaElement); }
</script>
<template>
  <QuireDialogContent :title="t('局部文字格式')" :description="t('选择一段文字，设置字体样式、字号、颜色或链接。')" size="large" :error-text="failure(draft.error)">
    <div class="qk-flow-rich qk-layout-section" @compositionstart="actions.fields({ composing:true })" @compositionend="actions.fields({ composing:false })">
      <QuireField :label="t('节点文字')" width="100%" v-slot="{ controlProps }"><QuireTextarea v-bind="controlProps" :model-value="draft.node.text" :maxlength="10000" :rows="4" width="100%" @update:model-value="actions.edit" @focus="capture" @select="capture" @keyup="capture" @mouseup="capture" /></QuireField>
      <span class="qk-flow-rich__selection qk-layout-caption" role="status">{{ t(controls.selected ? '选择了一段文字' : '请先选择文字') }}</span>
      <div class="qk-flow-rich__controls">
        <QuireToggleGroup :items="controls.formats" :label="t('局部文字格式')" :model-value="controls.pressed" multiple
          variant="outline" :disabled="controls.disabled" @update:model-value="actions.toggle">
          <template #item="{ item }"><QuireIcon :name="item.value" />{{ item.label }}</template>
        </QuireToggleGroup>
        <QuireInputNumber :model-value="draft.size" @update:model-value="actions.fields({ size: String($event ?? '') })" :label="t('字号')" :min="10" :max="72" :disabled="draft.composing" width="100px" />
        <QuireButton variant="outline" :disabled="controls.sizeDisabled" @click="actions.size">{{ t('应用字号') }}</QuireButton>
        <QuireColorPicker :model-value="draft.color" @update:model-value="actions.fields({ color: String($event ?? '') })" :label="t('局部文字颜色')" :show-alpha="false" :allow-reset="false" />
        <QuireButton variant="outline" :disabled="controls.disabled" @click="actions.color">{{ t('应用颜色') }}</QuireButton>
      </div>
      <div class="qk-flow-rich__link"><QuireField :label="t('链接地址')" width="100%" v-slot="{ controlProps }"><QuireInput v-bind="controlProps" :model-value="draft.link" @update:model-value="actions.fields({ link: String($event ?? '') })" :maxlength="2048" placeholder="https://" width="100%" /></QuireField><QuireButton variant="outline" :disabled="controls.disabled || !draft.link" @click="actions.link">{{ t('应用链接') }}</QuireButton><QuireButton variant="ghost" :disabled="controls.disabled" @click="actions.unlink">{{ t('移除链接') }}</QuireButton></div>
      <div class="qk-flow-rich__preview qk-layout-break" :aria-label="t('文字预览')" :style="flowCaptionStyle(draft.node)"><span v-for="(run, index) in preview" :key="index" :style="flowRunStyle(run.format)">{{ run.text }}</span></div>
      <div class="qk-flow-rich__secondary"><QuireButton variant="text" :disabled="controls.disabled" @click="actions.clear">{{ t('清除局部格式') }}</QuireButton><QuireButton v-if="controls.activeLink" variant="text" @click="actions.openLink">{{ t('打开链接') }}<template #trailing><QuireIcon name="externalLink" /></template></QuireButton></div>
    </div>
    <template #footer><QuireButton variant="outline" @click="emit('close')">{{ t('取消') }}</QuireButton><QuireButton variant="solid" color="primary" :disabled="draft.composing" @click="actions.save(apply, () => emit('close'))">{{ t('应用文字') }}</QuireButton></template>
  </QuireDialogContent>
</template>
