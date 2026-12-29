<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from "vue";
import { QuireButton, QuireIcon, QuireInput, QuireSwitch, QuireTextarea } from "@quirekit/ui/vue";
import type { MdDocumentPropertyRowProps } from "./types";
import { mdPropertyRow } from "../../workspace/properties/presentation";
import { mdPropertyDraft, saveMdProperty, removeMdProperty } from "../../workspace/properties/edit";
import type { MdPropertyDraft } from "../../workspace/properties/types";
import PropertyAction from "./action.vue";
import PropertyValue from "./value.vue";

const props = defineProps<MdDocumentPropertyRowProps>();
const root = ref<HTMLElement>(), editing = ref(false), draft = ref(""), error = ref("");
const session = shallowRef<MdPropertyDraft>();
const english = computed(() => props.view.locale === "en");
const row = computed(() => mdPropertyRow(props.view, props.entry));
const expanded = ref(false), long = ref(false);
watch(() => props.view.readOnly, value => { if (value) editing.value = false; });

/** Captures the accepted source snapshot before opening a local form draft. */
async function begin(): Promise<void> {
  session.value = mdPropertyDraft(props.view, props.entry); draft.value = session.value.text; error.value = ""; editing.value = true;
  await nextTick(); root.value?.querySelector<HTMLElement>("input, textarea, [role=switch]")?.focus();
}
/** @param event - Optional cancel event; composition retains its own Escape key. Returns focus to the value after closing the draft. */
async function close(event?: KeyboardEvent | MouseEvent): Promise<void> {
  if (event && "isComposing" in event && event.isComposing) return;
  editing.value = false; error.value = ""; await nextTick(); root.value?.querySelector<HTMLButtonElement>("[data-property-edit]")?.focus();
}
/** @param event - Optional keyboard submit, including IME ownership. */
function save(event?: KeyboardEvent): void {
  if (event?.isComposing || !session.value) return;
  event?.preventDefault();
  error.value = saveMdProperty({ ...session.value, text: draft.value });
  if (!error.value) void close();
}
/** Removes a source entry only through the current canonical transaction contract. */
async function remove(): Promise<void> {
  if (!root.value) return;
  const result = removeMdProperty(props.view, props.entry, root.value);
  if (typeof result === "string") error.value = result;
  else { await nextTick(); result(); }
}
</script>
<template>
  <div ref="root" class="md-properties__row" :data-property-key="entry.key" @keydown.esc.stop="close">
    <div class="md-properties__key" :title="entry.key"><span v-if="typeof entry.value === 'number'" aria-hidden="true">#</span><QuireIcon v-else :name="row.icon" :size="16" /><span>{{ entry.key }}</span></div>
    <div class="md-properties__value" :class="{ 'md-properties__value--expanded': expanded }">
      <template v-if="editing">
        <div class="md-properties__editor">
          <QuireSwitch v-if="row.toggle" :checked="draft === 'true'" :label="entry.key" size="sm" @update:checked="draft = String($event)" />
          <QuireTextarea v-else-if="row.multiline"
            v-model="draft" :aria-label="entry.key" :rows="2" :max-rows="6" auto-resize width="100%" size="sm" :invalid="!!error" @keydown.ctrl.enter="save" @keydown.meta.enter="save" />
          <QuireInput v-else v-model="draft" :aria-label="entry.key" size="sm" width="100%" :invalid="!!error" @keydown.enter="save" />
          <div class="md-properties__actions">
            <PropertyAction :label="row.save" icon="check" primary @click="save()" />
            <PropertyAction :label="row.cancel" icon="close" @click="close" />
          </div>
        </div>
        <small v-if="row.list" class="md-properties__muted">{{ row.listHint }}</small>
      </template>
      <div v-else class="md-properties__preview">
        <QuireButton v-if="row.editable" data-property-edit class="md-properties__value-button" size="sm" variant="ghost" :aria-label="row.edit" @click="begin">
          <PropertyValue :entry="entry" :expanded="expanded" :english="english" @overflow="long = $event" />
          <template #trailing><QuireIcon class="md-properties__edit-hint" name="edit" :size="12" /></template>
        </QuireButton>
        <div v-else class="md-properties__readonly"><PropertyValue :entry="entry" :expanded="expanded" :english="english" @overflow="long = $event" /></div>
        <PropertyAction v-if="long" :label="expanded ? row.collapse : row.expand" :icon="expanded ? 'chevronUp' : 'chevronDown'" :aria-expanded="expanded" @click="expanded = !expanded" />
        <PropertyAction v-if="row.editable" class="md-properties__remove" :label="row.remove" icon="trash" @click="remove" />
      </div>
      <QuireButton v-if="!row.simple" class="md-properties__source-hint" size="xs" variant="ghost" @click="view.editSource">{{ row.source }}</QuireButton>
      <div v-if="error" role="alert" class="md-properties__error">{{ error }}</div>
    </div>
  </div>
</template>
