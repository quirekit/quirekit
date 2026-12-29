<script setup lang="ts">
import ShapeAppearance from "./appearance.vue";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { QuireToolbar, QuireToolbarAction, QuireToolbarToggle, QuireToolbarField, QuireToolbarColorPickerDisclosure,
  QuireIcon, QuireColorPicker, QuireCombobox, QuireSelect } from "@quirekit/ui/vue";
import type { WhiteboardControl } from "../board/types";

const props = defineProps<{ toolbar: Extract<WhiteboardControl, { kind: "toolbar" }> }>();
const expanded = ref("");
const row = ref<HTMLElement | null>(null);
onMounted(() => props.toolbar.bindRow?.(row.value));
onBeforeUnmount(() => props.toolbar.bindRow?.(null));
watch(() => props.toolbar.target, () => { expanded.value = ""; });
</script>

<template>
  <QuireToolbar :label="toolbar.label" variant="plain" align="start" :overflow="toolbar.bindRow ? 'scroll' : 'visible'" preserve-focus>
    <div ref="row" class="qk-board-format">
      <template v-for="entry in toolbar.items" :key="entry.label">
        <QuireToolbarToggle v-if="entry.kind === 'command' && entry.pressed !== undefined"
          :label="entry.label" :model-value="entry.pressed" :data-action="entry.action" :disabled="!!entry.disabled" @activate="entry.execute">
          <QuireIcon :name="entry.icon" />
        </QuireToolbarToggle>
        <QuireToolbarAction v-else-if="entry.kind === 'command'" :label="entry.label" :disabled="!!entry.disabled"
          :class="entry.className" :data-action="entry.action" :data-testid="entry.testId"
          v-bind="{ ...entry.caption, ...(entry.shortcut && { shortcut: entry.shortcut }) }"
          :aria-haspopup="entry.menu ? 'menu' : undefined" @activate="entry.execute">
          <QuireIcon :name="entry.icon" />
        </QuireToolbarAction>
        <ShapeAppearance v-else-if="entry.kind === 'surface'" :entry="entry" />
        <QuireColorPicker v-else-if="entry.kind === 'color'" :label="entry.label"
          :model-value="entry.color === 'transparent' ? '#ffffff' : entry.color" :show-alpha="false"
          :allow-reset="!!entry.resetLabel" :reset-label="entry.resetLabel" :reset-active="entry.color === 'transparent'"
          @commit="entry.commit" @reset="entry.commit('transparent')">
          <template #trigger>
            <QuireToolbarColorPickerDisclosure :label="entry.label">
              <QuireIcon :name="entry.icon" :empty="entry.color === 'transparent'" :accent-color="entry.color" />
            </QuireToolbarColorPickerDisclosure>
          </template>
        </QuireColorPicker>
        <QuireToolbarField v-else-if="entry.kind === 'size'" class="qk-board-size" :expanded="expanded === entry.label" :label="entry.label" width="var(--board-size-width,72px)">
          <QuireCombobox @update:open="open => { expanded = open ? entry.label : ''; if (open) entry.opened?.(); }" :label="entry.label" :model-value="entry.value" :items="entry.items" size="sm" width="100%"
            :clearable="false" allow-custom-value :show-search-icon="false" placeholder="–"
            @update:model-value="value => entry.commit(value ?? null)" />
        </QuireToolbarField>
        <QuireToolbarField v-else :class="entry.kind === 'brush' ? 'qk-board-brush' : entry.kind === 'appearance' ? 'qk-board-note-design' : 'qk-board-connector'"
          :expanded="expanded === entry.label" :label="entry.label" :width="entry.width ?? 'auto'" >
          <QuireSelect @update:open="open => expanded = open ? entry.label : ''" :label="entry.label" :model-value="entry.value ?? ''" :items="entry.items" toolbar-item
            size="sm" width="100%" :content-width="entry.kind === 'brush' ? '180px' : entry.kind === 'appearance' ? '158px' : '124px'"
            @update:model-value="value => entry.commit(value ?? null)">
            <template v-if="entry.kind === 'brush' && entry.value" #leading>
              <canvas class="qk-board-brush-sample" aria-hidden="true"
                :ref="el => { if (el && entry.value) entry.sample?.(el as HTMLCanvasElement, entry.value); }" />
            </template>
            <template v-else-if="entry.kind === 'appearance'" #leading>
              <span class="qk-board-paper" :data-paper="entry.value" />
            </template>
            <template v-if="entry.kind === 'brush'" #item="{ item }">
              <span class="qk-board-paper-option"><canvas class="qk-board-brush-sample" aria-hidden="true"
                :ref="el => { if (el) entry.sample?.(el as HTMLCanvasElement, item.value); }" />{{ item.label }}</span>
            </template>
            <template v-else-if="entry.kind === 'appearance'" #item="{ item }">
              <span class="qk-board-paper-option"><span class="qk-board-paper" :data-paper="item.value" aria-hidden="true" />{{ item.label }}</span>
            </template>
          </QuireSelect>
        </QuireToolbarField>
      </template>
    </div>
  </QuireToolbar>
</template>
