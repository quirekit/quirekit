<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from "vue";
import { QuireButton, QuireCollapsible, QuireIcon, QuireInput } from "@quirekit/ui/vue";
import { mdPropertyPanel } from "../../workspace/properties/presentation";
import { mdPropertyDraft, saveMdProperty } from "../../workspace/properties/edit";
import type { MdPropertyDraft } from "../../workspace/properties/types";
import type { MdDocumentPropertiesProps } from "./types";
import PropertyRow from "./row.vue";
import PropertyAction from "./action.vue";
import "./styles.css";
const props = defineProps<MdDocumentPropertiesProps>();
const text = computed(() => mdPropertyPanel(props.view));
const adding = ref(false), key = ref(""), value = ref(""), error = ref(""), root = ref<HTMLElement>();
const session = shallowRef<MdPropertyDraft>();
const open = computed({ get: () => !props.view.collapsed, set: value => { props.view.setCollapsed(!value); } });
const all = ref(false);
watch(() => props.view.readOnly, readOnly => { if (readOnly) adding.value = false; });
/** Captures one header revision; local text remains a draft until saved. */
async function begin(): Promise<void> {
  session.value = mdPropertyDraft(props.view); key.value = ""; value.value = ""; error.value = ""; adding.value = true;
  await nextTick(); root.value?.querySelector<HTMLInputElement>("[data-property-add] input")?.focus();
}
/** @param event - Optional cancel event; composition retains its own Escape key. Restores focus to the add action. */
async function close(event?: KeyboardEvent | MouseEvent): Promise<void> {
  if (event && "isComposing" in event && event.isComposing) return;
  adding.value = false; error.value = ""; await nextTick(); root.value?.querySelector<HTMLButtonElement>("[data-property-add-trigger]")?.focus();
}
/** @param event - Optional keyboard submit, respecting composition. */
function add(event?: KeyboardEvent): void {
  if (event?.isComposing || !session.value) return;
  event?.preventDefault();
  error.value = saveMdProperty({ ...session.value, key: key.value, text: value.value });
  if (!error.value) { all.value = true; void close(); }
}
</script>
<template>
  <section ref="root" class="msfe-document-properties md-properties" tabindex="-1" :aria-label="text.title">
    <QuireCollapsible v-model:open="open" :title="text.title" variant="plain" size="sm">
      <template #trigger><span class="md-properties__heading"><QuireIcon name="slidersHorizontal" :size="16" /><span>{{ text.title }}</span><span class="md-properties__muted">{{ view.data.entries.length }}</span></span></template>
      <div class="md-properties__rows">
        <PropertyRow v-for="(entry, index) in view.data.entries" :hidden="!all && index >= text.limit" :key="entry.key" :entry="entry" :view="view" />
      </div>
      <div v-if="adding && !view.readOnly" data-property-add class="md-properties__add" @keydown.esc.stop="close">
        <QuireInput v-model="key" :aria-label="text.name" :placeholder="text.name" width="100%" size="sm" @keydown.enter="add" />
        <div class="md-properties__editor">
          <QuireInput v-model="value" :aria-label="text.value" :placeholder="text.value" width="100%" size="sm" @keydown.enter="add" />
          <div class="md-properties__actions">
            <PropertyAction :label="text.save" icon="check" primary @click="add()" />
            <PropertyAction :label="text.cancel" icon="close" @click="close" />
          </div>
        </div>
        <div v-if="error" role="alert" class="md-properties__error">{{ error }}</div>
      </div>
      <div class="md-properties__footer">
        <QuireButton v-if="!view.readOnly && !adding" data-property-add-trigger size="sm" variant="ghost" @click="begin"><template #leading><QuireIcon name="plus" /></template>{{ text.add }}</QuireButton>
        <QuireButton v-if="text.extra > 0" size="sm" variant="ghost" :aria-expanded="all" @click="all = !all">{{ all ? text.fewer : text.more }}</QuireButton>
        <QuireButton class="md-properties__source" size="sm" variant="ghost" @click="view.editSource"><template #leading><QuireIcon name="code" /></template>{{ text.source }}</QuireButton>
      </div>
    </QuireCollapsible>
  </section>
</template>
