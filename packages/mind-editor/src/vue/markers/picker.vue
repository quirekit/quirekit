<script setup lang="ts">
import { computed } from "vue";
import { QuireToggleGroup } from "@quirekit/ui/vue";
import type { MindMapDetailsPatch } from "@quirekit/mind-map";
import { mindMapMarkerSvg } from "@quirekit/mind-map-simple";
import { useMindEditorMessages } from "../messages";
import { mindMarkerChoices } from "../../ui/formatting/markers";
import type { MindEditorMarkerPickerProps } from "./types";
const { t } = useMindEditorMessages();
const props = defineProps<MindEditorMarkerPickerProps>();
const emit = defineEmits<{ /** One group's marker was chosen, or cleared with null. */ pick: [patch: MindMapDetailsPatch] }>();

const groups = computed(() => mindMarkerChoices(props.values, t));
</script>

<template>
  <div class="qk-mind-editor__markers" data-mind-field="marker" role="group" :aria-label="t('topicMarkers')">
    <div v-for="entry in groups" :key="entry.group.group" class="qk-mind-editor__marker-group" :data-mind-field="entry.field" :data-marker-group="entry.group.group">
      <span class="qk-mind-editor__marker-title" aria-hidden="true">{{ entry.title }}</span>
      <QuireToggleGroup :label="entry.title" :items="entry.items" :model-value="entry.value" :disabled="disabled" :read-only="readOnly" variant="ghost" size="sm" :columns="8"
        @update:model-value="emit('pick', { [entry.group.field]: $event[0] ?? null })">
        <template #item="{ item, pressed }"><span :class="['qk-mind-editor__marker-icon', pressed && 'qk-mind-editor__marker-icon--selected']" :title="item.label" v-html="mindMapMarkerSvg(item.value)" /></template>
      </QuireToggleGroup>
    </div>
  </div>
</template>
