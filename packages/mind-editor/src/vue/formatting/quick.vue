<script setup lang="ts">
import { computed, shallowRef, watch } from "vue";
import { QuireButton, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { MindMapFormatting, MindMapStylePatch } from "@quirekit/mind-map";
import { useMindEditorMessages } from "../messages";
import { mindEditorQuickStyleActive, mindEditorQuickStyles, mindEditorShapeOptions } from "../../ui/formatting/quick";
import type { MindShapeOption } from "../../ui/formatting/types";
import type { MindEditorQuickStyleContext } from "./types";

const { t } = useMindEditorMessages();
const props = defineProps<{ /** Public toolbar popup and host context. */ scope: QuireKitToolbarRendererScope }>();
const context = computed(() => props.scope.context as MindEditorQuickStyleContext);
const styles = computed(() => mindEditorQuickStyles(context.value.appearance, t));
const shapes = computed(() => mindEditorShapeOptions(t));
const current = shallowRef<MindMapFormatting>({});
/** Re-reads the selection's explicit formatting for the pressed states. */
function read(): void {
  try { current.value = context.value.editor.getFormatting(); } catch { current.value = {}; }
}
// The picker belongs to one selection; another selection or editor closes it. A command re-selects its
// topics while it runs, so identities are compared once it has finished.
let settled = "";
const selection = computed(() => {
  void context.value.state.selectionVersion;
  if (context.value.state.busy) return settled;
  try { return (settled = context.value.editor.getSelectedTopicIds().join("\n")); } catch { return ""; }
});
watch([() => context.value.editor, selection], (_next, previous) => {
  if (previous) props.scope.setExpanded(false);
}, { flush: "sync" });
watch(() => context.value.version, read, { immediate: true });
/** @param patch - Fields applied together to the selected topics. */
async function apply(patch: MindMapStylePatch): Promise<void> {
  const owner = context.value.editor;
  if (props.scope.disabled) return;
  try { await owner.format(patch); if (owner === context.value.editor) read(); } catch (reason) { context.value.report(reason); }
}
/** @param option - Outline choice. @returns Whether the selection already uses it. */
function shapeActive(option: MindShapeOption): boolean { return current.value.shape === option.shape; }
/** @param option - Outline choice. @returns SVG path of its silhouette in a 28 × 18 box. */
function silhouette(option: MindShapeOption): string {
  switch (option.shape) {
    case "rectangle": return "M3 3h22v12H3Z";
    case "rounded": return "M7 3h14a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Z";
    case "ellipse": return "M14 3c6 0 11 2.7 11 6s-5 6-11 6S3 12.3 3 9s5-6 11-6Z";
    case "diamond": return "M14 2l12 7-12 7L2 9Z";
    default: return "M5 3h18a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z";
  }
}
/** Opens the full format panel for fields the picker leaves out. */
function more(): void { props.scope.execute("panel"); props.scope.setExpanded(false); }
</script>

<template>
  <section class="qk-mind-quick-style" :aria-label="t('formatTopic')">
    <h3>{{ t('quickStyles') }}</h3>
    <div class="qk-mind-quick-style__grid">
      <button v-for="style in styles" :key="style.value" type="button" class="qk-mind-quick-style__tile" :aria-pressed="mindEditorQuickStyleActive(style, current)"
        :disabled="scope.disabled" @click="apply(style.patch)">
        <span class="qk-mind-quick-style__chip" :style="{ background: style.preview.fill, color: style.preview.color, borderColor: style.preview.border ?? 'transparent' }">{{ t('topicSample') }}</span>
        <span class="qk-mind-quick-style__label">{{ style.label }}</span>
      </button>
    </div>
    <h3>{{ t('shape') }}</h3>
    <div class="qk-mind-quick-style__shapes">
      <button v-for="option in shapes" :key="option.label" type="button" class="qk-mind-quick-style__tile" :aria-pressed="shapeActive(option)"
        :disabled="scope.disabled" @click="apply({ shape: option.shape ?? null })">
        <svg viewBox="0 0 28 18" width="28" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"
          :stroke-dasharray="option.shape ? undefined : '3 2'"><path :d="silhouette(option)" /></svg>
        <span class="qk-mind-quick-style__label">{{ option.label }}</span>
      </button>
    </div>
    <QuireButton size="sm" variant="ghost" color="neutral" class="qk-mind-quick-style__more" :disabled="scope.disabled" @click="more">{{ t('moreFormat') }}</QuireButton>
  </section>
</template>

<style scoped>
.qk-mind-quick-style { display: flex; flex-direction: column; gap: 8px; width: 264px; padding: 12px; }
.qk-mind-quick-style h3 { margin: 0; color: var(--qk-color-text-secondary); font-size: 12px; font-weight: 500; }
.qk-mind-quick-style__grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.qk-mind-quick-style__shapes { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
.qk-mind-quick-style__tile { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; padding: 6px 4px;
  border: 1px solid transparent; border-radius: var(--qk-radius-control); background: none; color: var(--qk-color-text-primary); font: inherit; cursor: pointer; }
.qk-mind-quick-style__tile:hover:not(:disabled) { background: var(--qk-color-surface-hover); }
.qk-mind-quick-style__tile[aria-pressed="true"] { border-color: var(--qk-color-action-primary); background: var(--qk-color-action-soft); }
.qk-mind-quick-style__tile:disabled { cursor: default; opacity: .5; }
.qk-mind-quick-style__tile:focus-visible { outline: 2px solid var(--qk-color-action-primary); outline-offset: 1px; }
.qk-mind-quick-style__chip { display: grid; place-items: center; width: 100%; height: 28px; border: 1.5px solid; border-radius: 6px; font-size: 12px; }
.qk-mind-quick-style__label { max-width: 100%; overflow: hidden; color: var(--qk-color-text-secondary); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.qk-mind-quick-style__more { align-self: stretch; margin-top: 2px; }
</style>
