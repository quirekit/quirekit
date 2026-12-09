<script setup lang="ts">
import { computed } from "vue";
import { QuireToggleGroup } from "@quirekit/ui/vue";
import { mindMapMarkerGroups, type MindMapDetailsPatch, type MindMapMarkerGroupDefinition } from "@quirekit/mind-map";
import { mindMapMarkerSvg } from "@quirekit/mind-map-simple";
import { useMindEditorMessages } from "../messages";
import type { MindEditorMessageKey } from "../../locale/types";
import type { MindEditorMarkerPickerProps } from "./types";
const { t } = useMindEditorMessages();
const props = defineProps<MindEditorMarkerPickerProps>();
const emit = defineEmits<{ /** One group's marker was chosen, or cleared with null. */ pick: [patch: MindMapDetailsPatch] }>();

/** @param words - Hyphenated identity part. @returns Its camel-cased message suffix. */
const camel = (words: string): string => words.split(/[-_]/u).map(word => word[0]!.toUpperCase() + word.slice(1)).join("");
const groupKeys = { tag: "markerGroupTag", priority: "markerGroupPriority", task: "markerGroupTask", flag: "markerGroupFlag",
  star: "markerGroupStar", person: "markerGroupPerson", symbol: "markerGroupSymbol" } as const;
const tagColors: Readonly<Record<string, string>> = { "dark-purple": "purple", grey: "gray" };

/** @param group - Marker group. @param id - Admitted marker. @returns Accessible marker name. */
function name(group: MindMapMarkerGroupDefinition, id: string): string {
  const suffix = id.slice(id.indexOf("-") + 1);
  if (group.group === "priority") return t("priority", { value: suffix });
  if (group.group === "task") return t(`task${camel(suffix)}` as MindEditorMessageKey);
  if (group.group === "symbol") return t(`symbol${camel(id.replace(/^c_symbol_|^symbol-/u, ""))}` as MindEditorMessageKey);
  return t("markerColored", { color: t(`color${camel(tagColors[suffix] ?? suffix)}` as MindEditorMessageKey), group: t(groupKeys[group.group]) });
}
// Older markers read from files are listed after the offered ones while a topic still carries them, so they can be seen and cleared.
const groups = computed(() => mindMapMarkerGroups.map(group => {
  const current = props.values[group.field];
  const ids = current && !group.offered.includes(current) ? [...group.offered, current] : group.offered;
  return { group, title: t(groupKeys[group.group]), value: current ? [current] : [], items: ids.map(id => ({ value: id, label: name(group, id) })) };
}));
</script>

<template>
  <div class="qk-mind-editor__markers" data-mind-field="marker" role="group" :aria-label="t('topicMarkers')">
    <div v-for="entry in groups" :key="entry.group.group" class="qk-mind-editor__marker-group" :data-mind-field="entry.group.field === 'flag' ? 'flag' : undefined" :data-marker-group="entry.group.group">
      <span class="qk-mind-editor__marker-title" aria-hidden="true">{{ entry.title }}</span>
      <QuireToggleGroup :label="entry.title" :items="entry.items" :model-value="entry.value" :disabled="disabled" :read-only="readOnly" variant="ghost" size="sm" :columns="8"
        @update:model-value="emit('pick', { [entry.group.field]: $event[0] ?? null })">
        <template #item="{ item, pressed }"><span :class="['qk-mind-editor__marker-icon', pressed && 'qk-mind-editor__marker-icon--selected']" :title="item.label" v-html="mindMapMarkerSvg(item.value)" /></template>
      </QuireToggleGroup>
    </div>
  </div>
</template>
