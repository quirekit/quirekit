<script setup lang="ts">
import { computed, inject, shallowRef } from "vue";
import { QuireButton, QuireChoicePicker, QuireCodeBlockHeader, QuireIcon, QuireSelect } from "@quirekit/ui/vue";
import { quireKitEditorIconData, type QuireKitChoiceSubmitRequest } from "@quirekit/ui";
import type { VueNodeViewComponentProps } from "@quirekit/msfe-vue";
import type { CodeBlockAttributes } from "@quirekit/msfe-code-block";
import { mdEditorKey, mdLocaleKey, mdNarrowKey } from "../context";
import { mdEditorMessages } from "../messages";
import { editorInput, useNarrowToolbar } from "../toolbar/presentation";
import { mdCodePicker, readMdCode } from "../../code/controls";
const props = defineProps<VueNodeViewComponentProps<CodeBlockAttributes>>();
const editor = inject(mdEditorKey), locale = inject(mdLocaleKey, shallowRef("zh-CN"));
const narrow = inject(mdNarrowKey, () => useNarrowToolbar(() => editor?.value), true);
const desktopOpen = shallowRef(false), mobileOpen = shallowRef(false), error = shallowRef("");
// An open choice keeps its control when the viewport crosses the product breakpoint.
const mobile = computed<boolean>(previous => desktopOpen.value || mobileOpen.value ? previous ?? narrow.value : narrow.value);
const text = computed(() => mdEditorMessages[locale.value]);
const picker = computed(() => mdCodePicker(editor?.value, props.nodeView, locale.value));
let committed = false;
/** @param request - A single mobile choice admitted by the public task lifecycle. */
function submit(request: QuireKitChoiceSubmitRequest): void {
  picker.value.select(request.value[0], request.signal);
  committed = true;
}
/** @param value - The desktop Select's committed value; rejected edits retain canonical attributes. */
function selectLanguage(value: string | undefined): void {
  error.value = "";
  try { picker.value.select(value); }
  catch (reason) { error.value = reason instanceof Error ? reason.message : text.value.rejected; }
}
/** @returns Existing editor input after a write, or the persistent language button on cancel. */
function finalFocus(): HTMLElement | null {
  return committed ? editorInput(editor?.value) : null;
}
/** Read only when copying; ordinary input never serializes a code block or the document. @returns Current mapped code body. */
function getCode(): string {
  return readMdCode(editor?.value, props.nodeView);
}
</script>
<template>
  <QuireCodeBlockHeader :get-code="getCode">
    <template #title>
      <QuireSelect v-if="!mobile" v-model:open="desktopOpen" :label="text.language"
        :model-value="picker.selected.value" :items="picker.items" :disabled="nodeView.readOnly"
        variant="text" size="xs" width="128px" content-width="176px" :content-props="{ lang: locale }"
        @value-change="selectLanguage" />
      <QuireChoicePicker v-else :title="text.language" :model-value="[picker.selected.value]" :items="picker.items"
        presentation="bottom"
        :disabled="nodeView.readOnly" searchable :submit="submit" :final-focus-el="finalFocus"
        @open-change="open => { mobileOpen = open; if (open) committed = false; }">
        <template #trigger="{ disabled }">
          <QuireButton :aria-label="text.language" :disabled="disabled" variant="ghost" size="sm">
            {{ picker.selected.label }}
            <template #trailing><QuireIcon :data="quireKitEditorIconData.chevronDown" /></template>
          </QuireButton>
        </template>
      </QuireChoicePicker>
      <span v-if="error" role="status" class="qk-type-helper text-qk-text-secondary">{{ error }}</span>
    </template>
  </QuireCodeBlockHeader>
</template>
