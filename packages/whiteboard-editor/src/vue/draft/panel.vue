<script setup lang="ts">
import { QuireButton } from "@quirekit/ui/vue";
import { useWhiteboardMessages } from "../messages";
const { locale, text, failure } = useWhiteboardMessages();
import type { DraftPanelProps } from "./types";
import "./panel.css";
defineProps<DraftPanelProps>();
defineEmits<{ /** Restores an unchanged-baseline checkpoint. */ restore: []; /** Discards only the inspected checkpoint. */ discard: []; /** Exports without replacing canonical content. */ download: [] }>();
</script>
<template>
  <div v-if="state?.candidate" class="qk-whiteboard-recovery" role="region" :aria-label="text.recovery">
    <div class="qk-whiteboard-recovery__copy qk-layout-caption">
      <strong>{{ state.status === 'conflict' ? text.recoveryConflict : text.recoveryFound }}</strong>
      <span>{{ state.status === 'conflict' ? text.recoveryConflictHint : text.recoveryHint }}</span>
      <time :datetime="new Date(state.candidate.updatedAt).toISOString()">{{ new Date(state.candidate.updatedAt).toLocaleString(locale) }}</time>
      <span v-if="error || state.error" role="alert">{{ failure(error || state.error, "storageUnavailable") }}</span>
    </div>
    <div class="qk-whiteboard-recovery__actions qk-layout-options">
      <QuireButton variant="ghost" :disabled="disabled" @click="$emit('discard')">{{ text.discardDraft }}</QuireButton>
      <QuireButton variant="outline" :disabled="disabled" @click="$emit('download')">{{ text.exportDraft }}</QuireButton>
      <QuireButton v-if="state.status === 'recovery'" variant="solid" color="primary" :disabled="disabled" @click="$emit('restore')">{{ text.restoreDraft }}</QuireButton>
    </div>
  </div>
</template>
