<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { QuireEditable } from "@quirekit/ui/vue";
import { documentTitle } from "../../workspace/document-title";

const props = defineProps<{
  /** Name last accepted by the product. */
  filename: string;
  /** Optional suffix excluded from editing. */
  extension?: string;
  /** Accessible field name. */
  label: string;
  /** Empty document label. */
  placeholder?: string;
  /** Maximum editable characters. */
  maxLength?: number;
  /** Host permission to display only. */
  readOnly?: boolean;
}>();
const emit = defineEmits<{ rename: [name: string] }>();
const title = computed(() => documentTitle(props.filename, props.extension));
const draft = ref(title.value);
watch(title, value => { draft.value = value; });

/**
 * Reconcile even rejected changes where the original prop stays unchanged.
 * @param name - Committed draft, before product-specific normalization.
 */
function commit(name: string): void {
  if (!props.readOnly) emit("rename", name);
  void nextTick(() => { draft.value = title.value; });
}
</script>

<template>
  <QuireEditable v-model="draft" variant="block" :label="label" hide-label :controls="false"
    submit-mode="both" auto-resize :max-length="maxLength ?? 120" :read-only="readOnly"
    v-bind="placeholder === undefined ? {} : { placeholder }" @value-commit="commit($event.value)" />
</template>
