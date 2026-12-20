<script setup lang="ts">
import { computed } from "vue";
import QuireButton from "../button/button.vue";
import QuireIcon from "../icon/icon.vue";
import { quireBlockHandleHeight, quireBlockHandleRadius, quireBlockHandleWidth, quireBlockToneColor } from "../../components/block-handle/presentation";
import type { QuireBlockHandleProps } from "../../components/block-handle/types";

const props = withDefaults(defineProps<QuireBlockHandleProps>(), { tone: "neutral" });
const typeStyle = computed(() => ({ color: quireBlockToneColor(props.tone) }));
// Fixed box: neither the theme's control height nor its surface radius reshapes the handle.
const boxStyle = { width: `${quireBlockHandleWidth}px`, height: `${quireBlockHandleHeight}px`, minHeight: `${quireBlockHandleHeight}px`, borderRadius: `${quireBlockHandleRadius}px` };
</script>
<template>
  <QuireButton size="xs" color="neutral" variant="outline" class="qk-block-handle" :aria-label="label" :style="boxStyle">
    <span class="qk-block-handle__content" aria-hidden="true">
      <span class="qk-block-handle__type" :style="typeStyle"><span v-if="badge" class="qk-type-helper">{{ badge }}</span><QuireIcon v-else-if="icon" :name="icon" :size="16" /></span>
      <QuireIcon name="gripVertical" :size="16" class="qk-block-handle__grip" />
    </span>
  </QuireButton>
</template>
