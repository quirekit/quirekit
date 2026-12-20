<script setup lang="ts">
import { QuireTabs } from "@quirekit/ui/vue";
import { computed } from "vue";
import type { ClassicEditorLocale } from "../../../types";
import {
  classicEditorInsertGroups,
  localizeClassicEditorInsertText
} from "../../../runtime/insert";
import type { ClassicEditorInsertGroupId } from "../../../types/insert";
import { getClassicEditorInsertMessage } from "./localization";

/** Inputs for wide-screen Insert group navigation. */
interface ClassicEditorInsertGroupRailProps {
  /** Mounted product locale. */
  readonly locale: ClassicEditorLocale;
  /** Selected semantic group or recent-success view. */
  readonly selected: ClassicEditorInsertGroupId | "recent";
  /** Whether recent-success state contains at least one visible item. */
  readonly hasRecent: boolean;
  /** Existing panel shared by the group filters. */
  readonly panelId: string;
  /** Live visible item count per semantic group. */
  readonly counts: Readonly<Record<ClassicEditorInsertGroupId, number>>;
}

/** Group selection event retaining a typed semantic group. */
interface ClassicEditorInsertGroupRailEmits {
  /** Reports the selected recent or semantic group. */
  select: [group: ClassicEditorInsertGroupId | "recent"];
}

const props = defineProps<ClassicEditorInsertGroupRailProps>();
const emit = defineEmits<ClassicEditorInsertGroupRailEmits>();
const entries = computed(() => [
  ...(props.hasRecent
    ? [{ id: "recent" as const, label: getClassicEditorInsertMessage(props.locale, "recent") }]
    : []),
  ...classicEditorInsertGroups.map((group) => ({
    id: group.id,
    label: localizeClassicEditorInsertText(group.label, props.locale)
  }))
]);

const tabs = computed(() => entries.value.map(({ id, label }) => ({ value: id, label, panelId: props.panelId })));

/** @param value - Group requested by keyboard navigation or pointer activation. */
function select(value: string | undefined): void {
  const group = entries.value.find(entry => entry.id === value);
  if (group) emit("select", group.id);
}
</script>

<template>
  <div class="qk-classic-insert-groups">
    <QuireTabs orientation="vertical" :loop-focus="false" :render-panels="false" :items="tabs"
      :label="getClassicEditorInsertMessage(locale, 'allGroups')" :model-value="selected" @update:model-value="select">
      <template #trigger="{ item }">
        <span class="qk-classic-insert-groups__label" :data-insert-group-tab="item.value">
          {{ item.label }}
          <span v-if="item.value !== 'recent'" class="qk-classic-insert-groups__count">{{ counts[item.value as ClassicEditorInsertGroupId] }}</span>
        </span>
      </template>
    </QuireTabs>
  </div>
</template>
