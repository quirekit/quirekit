<script setup lang="ts">
import { computed } from "vue";
import { QuireCombobox, QuireToolbarField } from "@quirekit/ui/vue";
import type { EditorUIFontFieldProps, EditorUIFontOption } from "./types";
const props = defineProps<EditorUIFontFieldProps>();
const emit = defineEmits<{ select: [value: string | number | null | undefined] }>();
const width = computed(() => props.scope.item.span === undefined ? props.width ?? (props.kind === "size" ? "72px" : "180px") : "100%");
// Keep the ribbon stable as the selection changes. Longer family names are available in full on hover.
const tooltip = computed(() => {
  if (props.kind !== "family") return undefined;
  const family = props.options.find(option => option.value === props.value)?.label ?? props.placeholder;
  return family ? `${props.label} · ${family}` : undefined;
});
</script>
<template>
 <QuireToolbarField v-slot="{ size }" :label="label" :tooltip="tooltip" :expanded="scope.expanded" :width="width">
  <QuireCombobox v-bind="scope.item.attributes" :open="scope.expanded" @update:open="scope.setExpanded($event === true)"
   :size="size" :class="controlClass" :disabled="scope.disabled || busy" :loading="busy" :width="width" :content-width="kind === 'size' ? '152px' : '240px'"
   :show-search-icon="false" :clearable="false" :allow-custom-value="allowCustomValue ?? false"
   :model-value="value" :items="options" :content-props="contentProps ?? {}" :placeholder="placeholder" :data-format-state="formatState" :label="label"
   @update:model-value="emit('select', $event)">
   <template #item="{ item }: { item: EditorUIFontOption }">
    <span v-if="item.availabilityMessage" class="qk-layout-column qk-layout-grow">
     <span class="qk-layout-truncate" :style="{ fontFamily: item.family }" :title="item.label">{{ item.label }}</span>
     <small class="qk-layout-truncate qk-layout-muted" :title="item.availabilityMessage">{{ item.availabilityMessage }}</small>
    </span>
    <span v-else :style="{ fontFamily: item.family }">{{ item.label }}</span>
   </template>
   <template v-if="emptyLabel" #empty>{{ emptyLabel }}</template>
  </QuireCombobox>
 </QuireToolbarField>
</template>
