<script setup lang="ts">
import type { QuireKitIconSize } from "../../components/icon";
import QuireIcon from "../icon/icon.vue";
const { icon = "close", size = 12 } = defineProps<{
  /** Accessible action name. */ readonly label: string;
  /** Mark drawn without a background; a clear mark by default. */ readonly icon?: string;
  /** Mark size in pixels. */ readonly size?: QuireKitIconSize;
}>();
</script>
<template>
  <button type="button" class="qk-field-action" :aria-label="label"><QuireIcon :name="icon" :size="size" /></button>
</template>
