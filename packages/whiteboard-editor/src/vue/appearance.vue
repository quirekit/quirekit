<script setup lang="ts">
import { computed, ref } from "vue";
import {
  QuireButton,
  QuireIcon,
  QuirePopoverAnchor,
  QuirePopoverContent,
  QuirePopoverRoot,
  QuirePopoverTrigger,
  QuireSelect,
  QuireSegmented,
  QuireSlider,
  QuireToolbarDisclosure,
  QuireTooltipContent,
  QuireTooltipRoot,
  QuireTooltipTrigger
} from "@quirekit/ui/vue";
import type { WhiteboardFormat } from "../board/types";

const props = defineProps<{ entry: Extract<WhiteboardFormat, { kind: "surface" }> }>();
const open = ref(false);
const property = ref("");
const active = computed(() => props.entry.groups.find((row) => row.key === property.value));
/** @param next - New inspector visibility. */
function change(next: boolean): void {
  property.value = next && props.entry.compact() ? props.entry.groups[0]!.key : "";
  open.value = next;
}
</script>

<template>
  <QuirePopoverRoot :open="open" @update:open="change" :placement="active ? 'top' : entry.groups[0]?.key === 'penOnly' ? 'bottom' : 'left-start'">
    <QuirePopoverAnchor><span class="qk-board-style-anchor" /></QuirePopoverAnchor>
    <QuirePopoverTrigger as-child>
      <QuireToolbarDisclosure
        :label="entry.label"
        :expanded="open"
        @update:expanded="change"
        :toggle-on-click="false"
        popup="dialog"
        indicator
      >
        <QuireIcon name="slidersHorizontal" />
      </QuireToolbarDisclosure>
    </QuirePopoverTrigger>
    <QuirePopoverContent padding="none" class="qk-board-surface" width="min(292px, calc(100vw - 24px))">
      <div v-if="open" class="qk-board-surface-list" :data-compact="!!active">
        <QuireSelect
          v-if="active"
          size="sm"
          :label="entry.label"
          width="100%"
          :model-value="active.key"
          :items="entry.groups.map((row) => ({ label: row.label, value: row.key }))"
          @update:model-value="
            (value) => {
              if (value) property = value;
            }
          "
        />
        <div v-for="row in active ? [active] : entry.groups" :key="row.key" class="qk-board-surface-row" :data-property="row.key">
          <span v-if="!active && row.control !== 'slider' && row.control !== 'action'">{{ row.label }}</span>
          <QuireButton v-if="row.control === 'action'" variant="ghost" size="sm" @click="row.commit('0')">
            <template #leading><QuireIcon :name="row.value === '1' ? 'minus' : 'plus'" /></template>{{ row.label }}
          </QuireButton>
          <QuireSlider v-else-if="row.control === 'slider'" :key="row.key + row.value" :label="row.label" :min="0" :max="100" :step="1" unit="%" :default-value="[Number(row.value)]" @value-change-end="values => row.commit(String(values[0]))" />
          <QuireSelect v-else-if="row.items.length>5" size="sm" width="100%" :items="row.items" :label="row.label" :model-value="row.value ?? ''" @update:model-value="value=>row.commit(value ?? null)" />
          <QuireSegmented v-else
            size="sm"
            equal
            :label="row.label"
            :model-value="row.value ?? ''"
            :items="row.items"
            @update:model-value="(value) => row.commit(value ?? null)"
          >
            <template #item="{ item }">
              <template v-if="row.control === 'choice' || ['opacity','textAlign','verticalAlign'].includes(row.key)">{{ item.label }}</template>
              <QuireTooltipRoot v-else placement="top">
                <QuireTooltipTrigger as-child>
                  <canvas
                    class="qk-board-swatch"
                    aria-hidden="true"
                    :ref="el => { if (el) row.sample(el as HTMLCanvasElement, item.value); }"
                  />
                </QuireTooltipTrigger>
                <QuireTooltipContent :content="item.label" />
              </QuireTooltipRoot>
            </template>
          </QuireSegmented>
          <QuireSlider v-if="row.key==='opacity'" :key="row.value ?? 'mixed'" hide-label :label="row.label" :min="0" :max="100" :step="1" unit="%" :default-value="[Number(row.value??100)]" @value-change-end="values=>row.commit(String(values[0]))" />
        </div>
      </div>
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
