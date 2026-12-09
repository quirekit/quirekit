<script setup lang="ts">
import { QuireIcon, QuireIconButton, QuireInspector } from "@quirekit/ui/vue";

const emit = defineEmits<{ /** Closes the signing workspace. */ close: [] }>();
defineSlots<{
  /** Scrollable library, placements and format-specific settings. */ default(): unknown;
  /** Signing actions, visible while the library scrolls. */ footer(): unknown;
}>();
</script>

<template>
  <aside class="qk-editor-signing-pane" aria-label="盖章签署" @keydown.esc.stop.prevent="emit('close')">
    <QuireInspector title="盖章签署" variant="embedded" width="100%" class="qk-editor-signing-pane__inspector">
      <template #actions>
        <QuireIconButton label="关闭盖章签署" size="sm" @click="emit('close')"><QuireIcon name="close" /></QuireIconButton>
      </template>
      <div class="qk-editor-signing-pane__content"><slot /></div>
      <template #footer><div class="qk-editor-signing-pane__actions"><slot name="footer" /></div></template>
    </QuireInspector>
  </aside>
</template>

<style scoped>
.qk-editor-signing-pane { min-height: 0; display: flex; flex-direction: column; }
.qk-editor-signing-pane__inspector { flex: 1; min-height: 0; }
.qk-editor-signing-pane__content { display: grid; gap: var(--qk-space-surface); padding: var(--qk-space-surface); }
.qk-editor-signing-pane__actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--qk-space-inline); }
</style>
