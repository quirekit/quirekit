<script setup lang="ts">
import { Menu } from "@ark-ui/vue/menu";

/** Public properties for a labeled Menu item group. */
interface Props {
  /** Stable group identity used by accessible relationships. */
  readonly id?: string;
  /** Optional visible label shown above the group rows. */
  readonly label?: string;
  /** Whether the label aligns with rows that reserve an indicator column. */
  readonly inset?: boolean;
}

/** Public slots exposed by a Menu item group. */
interface Slots {
  /** Rows contained by this visual and semantic group. */
  readonly default: () => unknown;
  /** Decorative mark before the label, such as the icon of the source the rows belong to. */
  readonly leading?: () => unknown;
  /** Short status after the label, such as a signed-in state; it is not read as part of the label. */
  readonly trailing?: () => unknown;
}

const { id, label, inset = false } = defineProps<Props>();
defineSlots<Slots>();
</script>

<template>
  <Menu.ItemGroup v-bind="id === undefined ? {} : { id }" class="qk-menu__group">
    <Menu.ItemGroupLabel
      v-if="label"
      :class="['qk-menu__group-label', { 'qk-menu__group-label--inset': inset, 'qk-menu__group-label--slotted': $slots.leading || $slots.trailing }]"
    >
      <template v-if="$slots.leading || $slots.trailing">
        <span v-if="$slots.leading" class="qk-menu__group-leading" aria-hidden="true"><slot name="leading" /></span>
        <span class="qk-menu__group-text">{{ label }}</span>
        <span v-if="$slots.trailing" class="qk-menu__trailing"><slot name="trailing" /></span>
      </template>
      <template v-else>{{ label }}</template>
    </Menu.ItemGroupLabel>
    <slot />
  </Menu.ItemGroup>
</template>
