<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef } from "vue";
import { EditorToolDialog } from "@quirekit/editor-ui/vue/workspace";
import { QuireButton, QuireInput, QuireTextarea, QuireField, QuireSegmented, QuireSelect, useQuireNarrowLayout } from "@quirekit/ui/vue";
import type { Editor, QuireJSONContent } from "@quirekit/core";
import type { RichContentRequest } from "../../rich-content/types";
import { createBlockWebDraft } from "../../ui/insert/web";
import { useBlockLocale } from "../localization/use-locale";
import WebCard from "../web-card/card.vue";

const { t, localize } = useBlockLocale();
const props=defineProps<{/** Owner. */ editor:Editor;/** Captured source. */ request:RichContentRequest;/** Commit feedback. */ error:string}>();
const emit=defineEmits<{save:[content:readonly QuireJSONContent[]];close:[]}>();
const draft = createBlockWebDraft(props.editor, props.request);
const form = ref<HTMLElement>();
const compact = useQuireNarrowLayout(form,draft.compactWidth);
const state = shallowRef(draft.read());
onBeforeUnmount(draft.subscribe(() => state.value = draft.read()));
/** Explicitly confirm the chosen presentation before loading any embedded page. */
function save(): void {
  const content = draft.content();
  if (content) emit("save",content);
}
</script>
<template>
  <EditorToolDialog open :restore-focus="false" @update:open="!$event && emit('close')"
    :title="t(draft.title)" size="medium" :error-text="t(error || state.error)">
    <div ref="form" class="qk-rich-form">
      <QuireField :label="t('网页地址')" required><template #default="{controlProps}">
        <QuireInput v-bind="controlProps" :model-value="state.url" type="url" width="100%" placeholder="https://"
          :invalid="!!state.url && !state.metadata" @update:model-value="draft.update({url:$event})" />
      </template></QuireField>
      <QuireButton v-if="draft.resolve" variant="soft" :disabled="!state.metadata || state.busy" @click="draft.resolve">
        {{ t(state.busy ? "正在读取…" : "读取网页信息") }}
      </QuireButton>
      <QuireSelect v-if="compact" width="100%" :model-value="state.mode" :label="t('网页展示方式')" :items="localize(draft.views)"
        @update:model-value="$event && draft.update({mode:$event})" />
      <QuireSegmented v-else :model-value="state.mode" :label="t('网页展示方式')" :items="localize(draft.views)"
        @update:model-value="$event && draft.update({mode:$event})" />
      <QuireField :label="t('标题')"><template #default="{controlProps}">
        <QuireInput v-bind="controlProps" :model-value="state.title" width="100%" :placeholder="t(state.domain)" @update:model-value="draft.update({title:$event})" />
      </template></QuireField>
      <QuireField :label="t('说明')"><template #default="{controlProps}">
        <QuireTextarea v-bind="controlProps" :model-value="state.description" :rows="2" :placeholder="t('可选')" @update:model-value="draft.update({description:$event})" />
      </template></QuireField>
      <QuireField v-if="state.mode==='card'" :label="t('封面地址')"><template #default="{controlProps}">
        <QuireInput v-bind="controlProps" :model-value="state.cover" width="100%" :placeholder="t('可选')" @update:model-value="draft.update({cover:$event})" />
      </template></QuireField>
      <QuireSelect v-if="state.mode==='preview'" :model-value="state.height" :label="t('预览高度')" width="100%" :items="draft.heights"
        @update:model-value="$event && draft.update({height:$event})" />
      <WebCard v-if="state.metadata && state.mode==='card'" :metadata="state.metadata" />
    </div>
    <template #footer>
      <QuireButton variant="text" @click="emit('close')">{{ t("取消") }}</QuireButton>
      <QuireButton variant="solid" color="primary" :disabled="!state.metadata || state.busy" @click="save">{{ t(draft.submit) }}</QuireButton>
    </template>
  </EditorToolDialog>
</template>
