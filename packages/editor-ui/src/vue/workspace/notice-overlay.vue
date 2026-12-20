<script setup lang="ts">
import { computed, ref, watchPostEffect } from "vue";
import { noticeBackground, observeNoticeVisibility } from "../../workspace/notice";
import type { EditorNoticeSource } from "../../workspace/types";

const props = defineProps<{
  /** Host-provided visibility policy. */
  source: EditorNoticeSource;
  /** Localized overlay and badge copy. */
  label: string;
  /** Host destination. */
  href: string;
  /** Accessible link description. */
  linkTitle: string;
  /** Product presentation hook for the badge. */
  badgeClass?: string;
}>();
const visible = ref(false);
const watermark = computed(() => noticeBackground(props.label));
watchPostEffect(cleanup => {
  cleanup(observeNoticeVisibility(props.source, value => { visible.value = value; }));
});
</script>

<template>
  <div v-if="visible" class="qk-notice-overlay" :style="{ backgroundImage: watermark }">
    <a class="qk-notice-overlay__badge" :class="badgeClass" :href="href" target="_blank"
      rel="noopener noreferrer" :title="linkTitle">{{ label }}</a>
  </div>
</template>
