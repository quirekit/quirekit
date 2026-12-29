<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue";
import { QuireCombobox, QuireField, QuireInput } from "@quirekit/ui/vue";
import type { MdDocumentLink, MdDocumentLinkSource } from "../../commands/types";
import type { MdEditorLocale } from "../types";
import { invalidMdAddress } from "../../workspace/draft";
import { mdEditorMessages } from "../messages";
import { mdDocumentChoices, searchMdDocuments } from "../document-links/search";
const props = withDefaults(defineProps<{
  /** Field language. */ locale: MdEditorLocale;
  /** Portable image rather than link. */ image: boolean;
  /** Host documents; adds a search that fills the address and text of a document link. */ documents?: MdDocumentLinkSource | undefined;
  /** Stable address input for initial task focus. */ addressId?: string;
  /** Address feedback uses the same policy as submission. */ invalidUrl?: boolean;
  /** Existing links need visible text when the label is explicitly editable. */ invalidLabel?: boolean;
  /** Existing formatted content remains owned by the document. */ showLabel?: boolean;
  /** Explanation when the task preserves the selected or formatted content. */ labelHint?: string;
}>(), { showLabel:true });
const url = defineModel<string>("url", { required: true }), label = defineModel<string>("label", { required: true }), title = defineModel<string>("title", { required: true });
const text = computed(() => mdEditorMessages[props.locale]);
const query = ref(""), results = shallowRef<readonly MdDocumentLink[]>([]), searching = ref(false), chosen = ref<string | null>(null);
const choices = computed(() => mdDocumentChoices(results.value));
watch(() => [query.value,props.documents] as const,([value,source],_old,cleanup) => {
  const stop = searchMdDocuments(source,value,found => {
    searching.value = !found;
    if (found) results.value = found;
  });
  if (stop) cleanup(stop);
},{immediate:true});
/** @param id - Chosen document, or null when the search is cleared. */
function choose(id: string | null | undefined): void {
  chosen.value = id ?? null;
  const draft = choices.value.select(id,props.showLabel === false ? undefined : label.value);
  if (!draft) return;
  url.value = draft.url;
  if (draft.label !== undefined) label.value = draft.label;
}
</script>
<template>
  <div class="flex flex-col gap-qk-surface-compact">
    <QuireField v-if="documents && !image" :label="text.documentLink" width="100%"><template #default="{ controlProps }">
      <QuireCombobox v-bind="controlProps" v-model:input-value="query" :model-value="chosen" :label="text.documentLink" :placeholder="text.searchDocuments"
        :items="choices.items"
        filter="none" :loading="searching" open-on-click width="100%" @update:model-value="choose">
        <template #loading>{{ text.loadingDocuments }}</template>
        <template #empty>{{ text.noDocuments }}</template>
      </QuireCombobox>
    </template></QuireField>
    <QuireField v-bind="addressId ? { controlId: addressId } : {}" :label="text.url" width="100%" required :invalid="invalidUrl || (image && invalidMdAddress(url,true))" :error-text="text.invalidUrl"><template #default="{ controlProps }"><QuireInput v-bind="controlProps" v-model="url" inputmode="url" autocomplete="off" autocapitalize="off" :spellcheck="false" size="md" :placeholder="text.addressPlaceholder" width="100%" data-md-destination /></template></QuireField>
    <QuireField v-if="showLabel !== false" :label="image ? text.alt : text.linkText" width="100%" :invalid="invalidLabel" :error-text="text.linkTextRequired"><template #default="{ controlProps }"><QuireInput v-bind="controlProps" v-model="label" size="md" :placeholder="image ? text.altPlaceholder : text.linkTextPlaceholder" width="100%" /></template></QuireField>
    <p v-else-if="labelHint" class="m-0 qk-type-helper text-qk-text-secondary">{{ labelHint }}</p>
    <QuireField :label="text.optionalTitle" width="100%"><template #default="{ controlProps }"><QuireInput v-bind="controlProps" v-model="title" size="md" :placeholder="text.titlePlaceholder" width="100%" /></template></QuireField>
  </div>
</template>
