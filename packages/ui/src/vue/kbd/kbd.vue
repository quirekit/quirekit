<script setup lang="ts">
import { computed } from "vue";
import type { QuireKitKbdSize } from "../../components/kbd";
import { chordText, keyLabel } from "../../components/kbd/labels";
/** Keyboard hints display a shortcut; they never register its action. */
interface Props {
  /** Keys in reading order. `Ctrl/⌘` or `Mod` stands for the platform's command key. */
  readonly keys: readonly string[];
  /** Localized accessible shortcut description. */
  readonly label?: string;
  /** Independent xs/sm/md keycap size; does not inherit button size. */
  readonly size?: QuireKitKbdSize;
}
const props = withDefaults(defineProps<Props>(), { size: "sm" });
const accessible = computed(() => props.label ?? keyLabel(props.keys));
</script>
<template>
  <kbd :class="['qk-kbd', `qk-kbd--${size}`]"><span aria-hidden="true" data-allow-mismatch="text">{{ chordText(keys) }}</span><span class="sr-only" data-allow-mismatch="text">{{ accessible }}</span></kbd>
</template>
