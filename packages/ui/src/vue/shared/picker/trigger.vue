<script setup lang="ts">
import { Drawer } from '@ark-ui/vue/drawer';
import { Popover } from '@ark-ui/vue/popover';
import { inject } from 'vue';
import FieldAction from '../../input/field-action.vue';
import QuireIcon from '../../icon/icon.vue';
import { pickerSurfaceKey } from './context';
defineProps<{
  /** Accessible opening action of an editable field. */ readonly label: string;
  /** Calendar or clock mark. */ readonly icon: 'calendar' | 'clock';
  /** Field permissions. */ readonly disabled: boolean;
}>();
const context = inject(pickerSurfaceKey)!;
</script>
<template>
  <!-- Only a typed field needs a separate opening action; otherwise the value itself opens the panel. -->
  <component :is="context.bottom.value ? Drawer.Trigger : Popover.Trigger" v-if="context.editable.value" as-child>
    <FieldAction :label="label" :icon="icon" :size="16" :disabled="disabled" />
  </component>
  <span v-else class="qk-picker__icon" aria-hidden="true"><QuireIcon :name="icon" :size="16" /></span>
</template>
