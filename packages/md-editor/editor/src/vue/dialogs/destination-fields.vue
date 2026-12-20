<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from "vue";
import { QuireCombobox, QuireField, QuireInput } from "@quirekit/ui/vue";
import type { MdDocumentLink, MdDocumentLinkSource } from "../../commands/types";
import type { MdEditorLocale } from "../types";
import { mdEditorMessages } from "../messages";
import { resolveMdMentions } from "../mentions/provider";
const props = defineProps<{
  /** Field language. */ locale: MdEditorLocale;
  /** Portable image rather than link. */ image: boolean;
  /** Host documents; adds a search that fills the address and text of a document link. */ documents?: MdDocumentLinkSource | undefined;
  /** Stable address input for initial task focus. */ addressId?: string;
  /** Address feedback uses the same policy as submission. */ invalidUrl?: boolean;
  /** Existing links need visible text when the label is explicitly editable. */ invalidLabel?: boolean;
  /** Existing formatted content remains owned by the document. */ showLabel?: boolean;
  /** Explanation when the task preserves the selected or formatted content. */ labelHint?: string;
}>();
const url = defineModel<string>("url", { required: true }), label = defineModel<string>("label", { required: true }), title = defineModel<string>("title", { required: true });
const text = computed(() => mdEditorMessages[props.locale]);
const query = ref(""), results = shallowRef<readonly MdDocumentLink[]>([]), searching = ref(false), chosen = ref<string | null>(null);
let pending: AbortController | undefined, timer: ReturnType<typeof setTimeout> | undefined;
// Searches as the user types, cancelling the previous request; an empty query asks the host for suggestions.
watch(query, (value) => {
  clearTimeout(timer); pending?.abort();
  if (!props.documents) return;
  searching.value = true;
  timer = setTimeout(async () => {
    const controller = pending = new AbortController();
    try { const found = await resolveMdMentions(props.documents!, { query: value, signal: controller.signal }); if (!controller.signal.aborted) results.value = found.slice(0, 8); }
    catch { if (!controller.signal.aborted) results.value = []; }
    finally { if (!controller.signal.aborted) searching.value = false; }
  }, 150);
}, { immediate: true });
onBeforeUnmount(() => { clearTimeout(timer); pending?.abort(); });
/** @param id - Chosen document, or null when the search is cleared. */
function choose(id: string | null | undefined): void {
  chosen.value = id ?? null;
  const document = id ? results.value.find(item => item.id === id) : undefined;
  if (!document) return;
  url.value = document.url;
  if (props.showLabel !== false && !label.value.trim()) label.value = document.label;
}
</script>
<template>
  <div class="flex flex-col gap-qk-surface-compact">
    <QuireField v-if="documents && !image" :label="text.documentLink" width="100%"><template #default="{ controlProps }">
      <QuireCombobox v-bind="controlProps" v-model:input-value="query" :model-value="chosen" :label="text.documentLink" :placeholder="text.searchDocuments"
        :items="results.map(item => ({ value: item.id, label: item.label, ...(item.description ? { description: item.description } : {}) }))"
        filter="none" :loading="searching" open-on-click width="100%" @update:model-value="choose">
        <template #loading>{{ text.loadingDocuments }}</template>
        <template #empty>{{ text.noDocuments }}</template>
      </QuireCombobox>
    </template></QuireField>
    <QuireField v-bind="addressId ? { controlId: addressId } : {}" :label="text.url" width="100%" required :invalid="invalidUrl" :error-text="text.invalidUrl"><template #default="{ controlProps }"><QuireInput v-bind="controlProps" v-model="url" inputmode="url" autocomplete="off" autocapitalize="off" :spellcheck="false" size="md" :placeholder="text.addressPlaceholder" width="100%" data-md-destination /></template></QuireField>
    <QuireField v-if="showLabel !== false" :label="image ? text.alt : text.linkText" width="100%" :invalid="invalidLabel" :error-text="text.linkTextRequired"><template #default="{ controlProps }"><QuireInput v-bind="controlProps" v-model="label" size="md" :placeholder="image ? text.altPlaceholder : text.linkTextPlaceholder" width="100%" /></template></QuireField>
    <p v-else-if="labelHint" class="m-0 qk-type-helper text-qk-text-secondary">{{ labelHint }}</p>
    <QuireField :label="text.optionalTitle" width="100%"><template #default="{ controlProps }"><QuireInput v-bind="controlProps" v-model="title" size="md" :placeholder="text.titlePlaceholder" width="100%" /></template></QuireField>
  </div>
</template>
