<script setup lang="ts">
import { computed, shallowRef } from "vue";
import { QuireButton, QuireIcon, QuireIconButton, QuireDialogContent, QuireInput, QuireField, QuireSelect, QuireTextarea } from "@quirekit/ui/vue";
import type { FlowchartNode, FlowchartNodeContent, FlowchartFieldKey } from "@quirekit/flowchart";
import { bindFlowMembers, createFlowMembers, flowMemberControls } from "../../ui/text/members";
import { useFlowMessages } from "../messages";
import "./styles.css";

const { t, locale } = useFlowMessages();
const props = defineProps<{
  /** Stable source captured only when the dialog opens. */ node: FlowchartNode;
  /** Applies against the opening target and instance, or throws. */ apply: (content: FlowchartNodeContent) => void;
}>();
const emit = defineEmits<{ close: [] }>();
const draft = shallowRef(createFlowMembers(props.node));
const actions = bindFlowMembers(draft.value, value => { draft.value = value; });
const controls = computed(() => flowMemberControls(draft.value, locale.value));
/** Commits the entire source or keeps the draft with inline feedback. */
function save(): void { actions.save(props.apply, () => emit("close")); }
</script>

<template>
  <QuireDialogContent :title="controls.title" :description="controls.description" size="large"
    :class="draft.uml ? '' : 'qk-flow-members'" v-bind="draft.uml ? { height:'auto' } : {}">
    <form :class="draft.uml ? 'qk-flow-class-form qk-layout-section' : 'qk-flow-members__form qk-layout-section'"
      @submit.prevent="save" @compositionstart="actions.update({ composing:true })" @compositionend="actions.update({ composing:false })">
      <QuireField :label="controls.name" width="100%" v-slot="{ controlProps }">
        <QuireInput v-bind="controlProps" :model-value="draft.title" @update:model-value="actions.update({ title:$event })" width="100%" :maxlength="10000" />
      </QuireField>
      <div v-if="draft.uml" class="qk-flow-class-form__sections qk-layout-section">
        <QuireField v-for="section in controls.sections" :key="section.key" :label="section.label" width="100%" v-slot="{ controlProps }">
          <QuireTextarea v-bind="controlProps" :model-value="draft[section.key]" @update:model-value="actions.update({ [section.key]:$event })"
            width="100%" :rows="8" :maxlength="30100" spellcheck="false" />
        </QuireField>
      </div>
      <template v-else>
        <div class="qk-flow-members__head qk-layout-caption" aria-hidden="true"><span v-for="label in controls.headings" :key="label">{{ label }}</span></div>
        <div class="qk-flow-members__rows qk-layout-field" role="group" :aria-label="t('实体字段')">
          <div v-for="(field, index) in draft.fields" :key="field.localId" class="qk-flow-members__row">
            <QuireInput :model-value="field.name" :aria-label="t('字段 {index} 名称', { index:index + 1 })" width="100%" :maxlength="300"
              @update:model-value="actions.field(field.localId, { name:$event })" />
            <QuireInput :model-value="field.type" :aria-label="t('字段 {index} 类型', { index:index + 1 })" width="100%" :maxlength="300"
              @update:model-value="actions.field(field.localId, { type:$event })" />
            <QuireSelect :model-value="field.key" :items="controls.keys" :label="t('字段 {index} 键', { index:index + 1 })" width="100%"
              @update:model-value="$event && actions.field(field.localId, { key:$event as FlowchartFieldKey })" />
            <div class="qk-flow-members__row-actions">
              <QuireIconButton variant="ghost" :label="t('上移字段 {index}', { index:index + 1 })" :disabled="index === 0" @click="actions.move(field.localId, -1)"><QuireIcon name="moveUp" /></QuireIconButton>
              <QuireIconButton variant="ghost" :label="t('下移字段 {index}', { index:index + 1 })" :disabled="index === draft.fields.length - 1" @click="actions.move(field.localId, 1)"><QuireIcon name="moveDown" /></QuireIconButton>
              <QuireIconButton variant="ghost" :label="t('删除字段 {index}', { index:index + 1 })" @click="actions.remove(field.localId)"><QuireIcon name="trash" /></QuireIconButton>
            </div>
          </div>
        </div>
        <QuireButton variant="outline" :disabled="!controls.canAdd" @click="actions.add">{{ t('添加字段') }}</QuireButton>
      </template>
      <p v-if="controls.hint" role="status">{{ controls.hint }}</p>
      <p v-if="controls.error" role="alert">{{ controls.error }}</p>
    </form>
    <template #footer>
      <QuireButton variant="outline" @click="emit('close')">{{ t('取消') }}</QuireButton>
      <QuireButton color="primary" variant="solid" :disabled="controls.disabled" @click="save">{{ controls.confirm }}</QuireButton>
    </template>
  </QuireDialogContent>
</template>
