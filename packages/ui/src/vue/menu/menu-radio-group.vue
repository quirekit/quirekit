<script setup lang="ts">
import { Menu } from "@ark-ui/vue/menu";

/** Public properties for a radio-option group inside a Menu. */
interface Props {
  /** Stable group identity used by accessible relationships. */
  readonly id?: string;
  /** Optional visible label shown above the radio options. */
  readonly label?: string;
  /** Value of the checked option. */
  readonly modelValue: string;
}

/** Public slots exposed by a Menu radio group. */
interface Slots {
  /** Radio items belonging to this mutually exclusive option set. */
  readonly default: () => unknown;
}

const { id, label } = defineProps<Props>();
const emit = defineEmits<{
  /** Option chosen by the user, including the one that is already checked. */
  "update:modelValue": [value: string];
}>();
defineSlots<Slots>();
</script>

<template>
  <Menu.RadioItemGroup
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    v-bind="id === undefined ? {} : { id }"
    class="qk-menu__group"
  >
    <Menu.ItemGroupLabel
      v-if="label"
      class="qk-menu__group-label"
    >
      {{ label }}
    </Menu.ItemGroupLabel>
    <slot />
  </Menu.RadioItemGroup>
</template>
