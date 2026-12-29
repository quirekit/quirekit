<script setup lang="ts">
import { computed, type HTMLAttributes } from "vue";
import { QuireButton, QuireField, QuireInputNumber, QuireSelect, QuireToolbarSheetActions } from "@quirekit/ui/vue";
import type { QuireKitSelectItem } from "@quirekit/ui";

const props = defineProps<{
  /** Supported grid modes, including any product-specific character mode. */
  modes: readonly QuireKitSelectItem[];
  /** Current grid mode. */
  mode: string;
  /** Localized scope options; omit them when the product asks for the scope itself. */
  scopes?: readonly QuireKitSelectItem[];
  /** Draft lines per page, absent while cleared. */
  lines: number | null;
  /** Draft characters per line, absent while cleared. */
  characters: number | null;
  /** Display the character field and its explanation. */
  characterGrid: boolean;
  /** Host validation and document availability. */
  valid: boolean;
  /** Explanation for a multi-column section. */
  unsupported: boolean;
  /** Previous submission failed. */
  error: boolean;
  /** Product-localized copy; the scope label goes with the scope options. */
  labels: Record<"mode" | "rows" | "characters" | "all" | "description" | "columns" | "error" | "cancel" | "apply", string> & { readonly scope?: string };
  /** Preserve input ownership in portalled select popups. */
  contentProps?: HTMLAttributes;
}>();
const scope = defineModel<"section" | "document">("scope", { required: true });
const emit = defineEmits<{
  mode: [value: string];
  count: [field: "lines" | "characters", value: number | null];
  cancel: [];
  apply: [];
}>();
const fields = computed(() => [
  { key: "lines", label: props.labels.rows, visible: props.mode !== "none" },
  { key: "characters", label: props.labels.characters, visible: props.characterGrid }
] as const);

/** @param field - Active count. @param value - Parsed input, including NaN while empty. */
function count(field: "lines" | "characters", value: number): void {
  emit("count", field, Number.isFinite(value) ? value : null);
}
</script>

<template>
  <div class="qk-editor-grid-form">
    <QuireField v-slot="{ controlProps }" :label="labels.mode" width="100%">
      <QuireSelect v-bind="controlProps" :label="labels.mode" :items="modes" :model-value="mode" width="100%" size="sm"
        :layer-offset="1" :content-props="contentProps ?? {}" @update:model-value="$event && emit('mode', $event)" />
    </QuireField>
    <template v-for="field in fields" :key="field.key">
      <QuireField v-if="field.visible" v-slot="{ controlProps }" :label="field.label" width="100%">
        <QuireInputNumber v-bind="controlProps" :label="field.label" :model-value="String(props[field.key] ?? '')"
          :min="1" :max="100" :step="1" :clamp-value-on-blur="false" width="100%" size="sm"
          @value-change="count(field.key, $event.valueAsNumber)" />
      </QuireField>
    </template>
    <QuireField v-if="scopes && labels.scope" v-slot="{ controlProps }" :label="labels.scope" width="100%">
      <QuireSelect v-bind="controlProps" :label="labels.scope" :items="scopes" :model-value="scope" width="100%" size="sm"
        :layer-offset="1" :content-props="contentProps ?? {}"
        @update:model-value="($event === 'section' || $event === 'document') && (scope = $event)" />
    </QuireField>
    <p v-if="scope === 'document'" class="qk-layout-note">{{ labels.all }}</p>
    <p v-if="characterGrid" class="qk-layout-note">{{ labels.description }}</p>
    <p v-if="unsupported" class="qk-layout-note" role="status">{{ labels.columns }}</p>
    <p v-else-if="error" class="qk-layout-note" role="alert">{{ labels.error }}</p>
    <footer class="qk-editor-form-actions">
      <QuireToolbarSheetActions v-slot="{ sheet }">
        <QuireButton v-if="!sheet" size="sm" variant="ghost" @click="emit('cancel')">{{ labels.cancel }}</QuireButton>
        <QuireButton size="sm" color="primary" variant="solid" :disabled="!valid" @click="emit('apply')">{{ labels.apply }}</QuireButton>
      </QuireToolbarSheetActions>
    </footer>
  </div>
</template>
