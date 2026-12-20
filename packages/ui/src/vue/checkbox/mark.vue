<script setup lang="ts">
import { inject } from "vue";
import type { QuireKitCheckboxSize, QuireKitCheckboxState } from "../../components/checkbox";
import { quireKitEditorIconData } from "../../components/icon/catalog";
import { quireKitIconRegistryKey } from "../icon/context";
import QuireIcon from "../icon/icon.vue";

/** Paint only. The owning checkbox or tree node handles focus, input and state. */
defineProps<{
  /** State from the owning Ark control. */
  checked: QuireKitCheckboxState;
  /** Square and glyph scale, independent of the owning row height. */
  size: QuireKitCheckboxSize;
}>();
const icons = inject(quireKitIconRegistryKey, undefined);
</script>

<template>
  <span
    aria-hidden="true"
    :class="['qk-checkbox__control', `qk-checkbox__control--${size}`]"
    :data-state="checked === 'indeterminate' ? 'indeterminate' : checked ? 'checked' : 'unchecked'"
  >
    <span class="qk-checkbox__indicator">
      <QuireIcon name="check" :data="icons?.resolve('check') ?? quireKitEditorIconData.check" />
    </span>
    <span class="qk-checkbox__mixed-mark" />
  </span>
</template>
