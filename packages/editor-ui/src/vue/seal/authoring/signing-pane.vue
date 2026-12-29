<script setup lang="ts">
import { QuireIcon, QuireIconButton, QuireInspector } from "@quirekit/ui/vue";
import "./styles.css";

defineProps<{
  /** Language of the built-in labels. Defaults to Chinese. */ locale?: string | undefined;
}>();
const emit = defineEmits<{ /** Closes the signing workspace. */ close: [] }>();
defineSlots<{
  /** Scrollable library, placements and format-specific settings. */ default(): unknown;
  /** Signing actions, visible while the library scrolls. */ footer(): unknown;
}>();
</script>

<template>
  <aside class="qk-editor-signing-pane qk-layout-column" :aria-label="locale === 'en' ? 'Sign and stamp' : '盖章签署'" @keydown.esc.stop.prevent="emit('close')">
    <QuireInspector :title="locale === 'en' ? 'Sign and stamp' : '盖章签署'" variant="embedded" width="100%" class="qk-editor-signing-pane__inspector">
      <template #actions>
        <QuireIconButton inline class="qk-panel-close" :label="locale === 'en' ? 'Close signing pane' : '关闭盖章签署'" @click="emit('close')"><QuireIcon name="close" /></QuireIconButton>
      </template>
      <div class="qk-editor-signing-pane__content qk-layout-panel"><slot /></div>
      <template #footer><div class="qk-editor-signing-pane__actions qk-layout-row"><slot name="footer" /></div></template>
    </QuireInspector>
  </aside>
</template>
