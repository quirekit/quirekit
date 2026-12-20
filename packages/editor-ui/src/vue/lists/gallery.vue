<script setup lang="ts">
import { indexListPresets } from "../../formatting/lists/gallery";
import { computed, ref } from "vue";
import { QuireButton, QuireIcon, QuirePresetGallery, QuireSpace, QuireTabs } from "@quirekit/ui/vue";
import EditorListPreview from "./preview.vue";
import type { EditorListAction, EditorListPresetItem, EditorListPresetScope } from "../../formatting/lists/types";
import "./gallery.css";
const props = defineProps<{
  /** Accessible gallery label. */
  readonly label: string;
  /** Canonical preset projections. */
  readonly items: readonly EditorListPresetItem[];
  /** Localized single/multilevel tabs. */
  readonly scopes: readonly EditorListPresetScope[];
  /** Actions shared by ribbon and block lists, in product order. */
  readonly actions?: readonly EditorListAction[];
  /** Applied preset identity, independent of keyboard browse focus. */
  readonly selected?: string | null;
}>();
const emit = defineEmits<{ select: [value: string]; action: [key: EditorListAction["key"]] }>();
const catalog = computed(() => indexListPresets(props.items));
const activeScope = ref<string | undefined>(catalog.value.presets.get(props.selected ?? "")?.scope ?? props.scopes[0]?.value);
</script>
<template>
  <QuireSpace class="qk-editor-list-gallery" orientation="vertical" gap="surfaceCompact">
    <QuireTabs v-model="activeScope" :label="label" :items="scopes" lazy-mount unmount-on-exit content-padding="none">
      <template #content="{ item: tab }">
        <QuirePresetGallery :label="tab.label" hide-label :items="catalog.groups.get(tab.value) ?? []"
          :model-value="selected ?? null" presentation="icons" :max-columns="3" min-item-width="88px"
          class="qk-editor-list-gallery__presets" max-height="min(380px, 36dvh)" @select="emit('select', $event)">
          <template #preview="{ item }"><EditorListPreview :lines="catalog.presets.get(item.value)?.lines ?? []" :label="item.label" /></template>
        </QuirePresetGallery>
      </template>
    </QuireTabs>
    <QuireSpace v-if="actions?.length" gap="inline" :wrap="false" block>
      <QuireButton v-for="action in actions" :key="action.key" block class="qk-layout-grow" size="sm"
        :variant="action.variant ?? 'soft'" :disabled="action.disabled ?? false" :aria-label="action.accessibleLabel ?? action.label"
        @click="emit('action', action.key)">
        <template v-if="action.icon" #leading><QuireIcon :name="action.icon" /></template>
        {{ action.label }}
      </QuireButton>
    </QuireSpace>
    <slot />
  </QuireSpace>
</template>
