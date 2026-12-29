<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, reactive, ref, useId } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorToolDialog } from "@quirekit/editor-ui/vue/workspace";
import { QuireButton, QuireField, QuireInput, QuireInputNumber, QuireCheckbox, QuireImageCropper, type QuireKitImageCropperApi } from "@quirekit/ui/vue";
import type { BlockMediaTask } from "../../ui/media/types";
import { applyBlockMedia, blockMediaDimension, blockMediaDraft, blockMediaTitle } from "../../ui/media/form";

const { t } = useBlockLocale();
const formId = useId();
const props = defineProps<{
 /** Source-bound editing session. */ editor: Editor;
 /** Task and immutable original atom. */ source: BlockMediaTask;
}>();
const emit = defineEmits<{ close: [] }>();
const {task,src,maximumWidth} = props.source;
const draft = reactive(blockMediaDraft(props.source));
const crop = ref({ ...draft.crop }), cropper = ref<QuireKitImageCropperApi>();
const error = ref("");
const title = computed(() => t(blockMediaTitle(task)));
/** @param axis - Edited dimension. @param value - Numeric input draft. */
function dimension(axis: "width" | "height", value: string | number): void {
 Object.assign(draft,blockMediaDimension(props.source,draft,axis,value));
}
/** Applies one task in one history transaction, rejecting stale objects. */
function apply(): void {
 const message = applyBlockMedia(props.editor,props.source,draft,cropper.value?.getCrop());
 if (message === null) return;
 if (message) { error.value = t(message,{ max: Math.floor(maximumWidth) }); return; }
 emit("close"); props.editor.commands.focus();
}
</script>
<template>
 <EditorToolDialog open :restore-focus="false" @update:open="!$event && emit('close')"
   :title="title" :size="task === 'crop' ? 'large' : 'mini'" v-bind="task === 'crop' ? {} : { height: 'auto' }" :error-text="error">
   <QuireImageCropper v-if="task === 'crop'" ref="cropper" v-model="crop" :src="src" :alt="draft.alt || t('图片')" />
   <form v-else :id="formId" class="qk-layout-panel" @submit.prevent="apply">
   <template v-if="task === 'size'">
    <QuireField :label="t('宽度（px）')"><QuireInputNumber :label="t('图片宽度')" :min="32" :max="maximumWidth" :model-value="draft.width" @update:model-value="dimension('width', $event)" /></QuireField>
    <QuireField :label="t('高度（px）')"><QuireInputNumber :label="t('图片高度')" :min="24" :max="4000" :model-value="draft.height" @update:model-value="dimension('height', $event)" /></QuireField>
    <QuireCheckbox :label="t('锁定纵横比')" :checked="draft.lockAspectRatio" @update:checked="draft.lockAspectRatio = $event === true" />
   </template>
   <QuireField v-else :label="t(task === 'caption' ? '题注' : task === 'link' ? '链接地址' : '替代文本')">
    <QuireInput v-if="task === 'caption'" v-model="draft.caption" :aria-label="t('图片题注')" width="100%" />
    <QuireInput v-else-if="task === 'link'" v-model="draft.href" :aria-label="t('图片链接')" placeholder="https://example.com" width="100%" />
    <QuireInput v-else v-model="draft.alt" :aria-label="t('替代文本')" width="100%" />
   </QuireField>
   </form>
   <template #footer><QuireButton variant="text" @click="emit('close')">{{ t("取消") }}</QuireButton><QuireButton variant="solid" color="primary" v-bind="task === 'crop' ? {onClick:apply} : {type:'submit' as const,form:formId}">{{ t("应用") }}</QuireButton></template>
 </EditorToolDialog>
</template>
