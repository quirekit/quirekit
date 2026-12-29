<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { QuireActionMenu, QuireSegmented, QuireIconButton, QuireIcon, useQuireNarrowLayout, QuireButton, QuireFileIcon, QuireField, QuireInput, QuireSelect } from "@quirekit/ui/vue";
import { createDiagramWorkspace, type DiagramWorkspaceOptions } from "../controls";
import DiagramSource from "./source.vue";
import "./editor.css";

const props = defineProps<DiagramWorkspaceOptions>();
const emit = defineEmits<{ /** Host accepted one atomic save. */ saved: []; /** Draft cancelled. */ cancel: []; /** Source, grammar or title edited. */ change: [] }>();
const root = ref<HTMLElement>();
const compact = useQuireNarrowLayout(root);
const pane = ref("source");
const sourceEditor = ref<InstanceType<typeof DiagramSource>>();
const session = createDiagramWorkspace({ ...props });
const model = shallowRef(session.read());
const unsubscribe = session.subscribe(changed => {
  model.value = session.read();
  if (changed) emit("change");
});
let dispose: (() => void) | undefined;
onMounted(() => { dispose = session.mount(); });
watch(() => [props.locale, props.languages] as const, ([locale,languages]) => session.configure(locale,languages));
onBeforeUnmount(() => { unsubscribe(); dispose?.(); });
/** @returns Completion of the commit against the captured target. */
async function save() { if (await session.output("save")) emit("saved"); }
/** @param event - Host dialog Escape notification; source/search owns Escape while focused. */
function handleEscape(event: KeyboardEvent): void { sourceEditor.value?.handleEscape(event); }
defineExpose({ handleEscape });
</script>
<template>
  <div ref="root" class="qk-text-diagram-editor qk-scrollbars" :class="{ 'qk-text-diagram-editor--compact': compact }" data-qk-text-diagram-editor @keydown.stop @compositionstart="session.edit({composing:true})" @compositionend="session.edit({composing:false})">
    <div v-if="compact" class="qk-text-diagram-editor__switch">
      <QuireSegmented v-model="pane" :label="model.t.title" :items="model.panes" />
      <QuireActionMenu :title="model.t.export" :actions="model.outputs"
        :disabled="!!model.exportReason" presentation="bottom" @action="session.output($event.value === 'svg' ? 'svg' : 'png')">
        <template #trigger><QuireIconButton :label="model.t.export" :disabled="!!model.exportReason" :title="model.exportReason"><QuireIcon name="download" /></QuireIconButton></template>
      </QuireActionMenu>
    </div>
    <div class="qk-text-diagram-editor__content">
    <div v-if="!compact || pane === 'source'" class="qk-text-diagram-editor__toolbar">
      <QuireSelect :model-value="model.language" :items="model.languages" :label="model.t.language" :disabled="model.busy" :width="compact ? '100%' : '170px'" @update:model-value="session.changeLanguage" />
      <QuireSelect :model-value="model.template" @update:model-value="$event && session.edit({template:$event})" :items="model.templateItems" :label="model.t.template" :disabled="model.busy" :width="compact ? '100%' : '160px'" />
      <QuireButton variant="outline" :disabled="model.busy" @click="session.applyTemplate">{{ model.t.apply }}</QuireButton>
      <template v-if="!compact"><span class="qk-text-diagram-editor__spacer" />
      <QuireButton variant="ghost" :disabled="!!model.exportReason" :aria-description="model.exportReason" :title="model.exportReason" @click="session.output('svg')">
        <template #leading><QuireFileIcon kind="image" :size="16" /></template>{{ model.t.svg }}
      </QuireButton>
      <QuireButton variant="ghost" :disabled="!!model.exportReason" :aria-description="model.exportReason" :title="model.exportReason" @click="session.output('png')">
        <template #leading><QuireFileIcon kind="image" :size="16" /></template>{{ model.t.png }}
      </QuireButton></template>
    </div>
    <QuireField v-if="titleEditable" :label="model.t.name" width="100%"><template #default="{ controlProps }"><QuireInput v-bind="controlProps" :model-value="model.title" @update:model-value="session.edit({title:$event})" :disabled="model.busy" :maxlength="200" width="100%" /></template></QuireField>
    <div class="qk-text-diagram-editor__panes qk-layout-panel">
      <div v-show="!compact || pane === 'source'" class="qk-text-diagram-editor__source">
        <QuireField :label="model.t.source" :description="compact ? '' : model.t.sourceHint" :invalid="model.sourceLimit" :error-text="model.t.sourceLimit" width="100%">
          <template #meta><QuireButton size="sm" variant="text" :disabled="model.busy" @click="sourceEditor?.search()">{{ model.t.find }}</QuireButton></template>
          <template #default="{ controlProps }"><DiagramSource ref="sourceEditor" :source="model.source" @update:source="session.edit({source:$event})" :language="model.language" :locale="locale"
            :label="model.t.source" :id="controlProps.id" :described-by="controlProps['aria-errormessage'] ?? controlProps['aria-describedby']"
            :invalid="model.sourceLimit" :disabled="model.busy" @limit="session.edit({sourceLimit:$event})" /></template>
        </QuireField>
      </div>
      <section v-show="!compact || pane === 'preview'" class="qk-text-diagram-editor__preview" :aria-label="model.t.preview" :aria-busy="model.pending">
        <img v-if="model.previewUrl" :src="model.previewUrl" :alt="model.title || model.t.preview" />
        <p v-else role="status">{{ model.status }}</p>
      </section>
    </div>
    <div v-if="model.error" class="qk-text-diagram-editor__error" role="alert">{{ model.error }}<pre v-if="model.detail">{{ model.detail }}</pre><QuireButton variant="outline" :disabled="model.busy" @click="session.refresh">{{ model.t.retry }}</QuireButton></div>
    </div>
    <div class="qk-text-diagram-editor__footer">
      <small v-if="!compact">{{ model.t.local }}</small><span class="qk-text-diagram-editor__spacer" />
      <QuireButton variant="text" :disabled="model.busy" @click="emit('cancel')">{{ model.t.cancel }}</QuireButton>
      <QuireButton variant="solid" color="primary" :disabled="!model.canSave" :busy="model.busy" @click="save">{{ model.t.save }}</QuireButton>
    </div>
  </div>
</template>
