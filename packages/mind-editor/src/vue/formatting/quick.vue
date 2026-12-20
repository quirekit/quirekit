<script setup lang="ts">
import { computed, shallowRef, watch } from "vue";
import { QuirePresetGallery, QuireButton, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { MindMapFormatting, MindMapStylePatch } from "@quirekit/mind-map";
import { useMindEditorMessages } from "../messages";
import { mindEditorQuickStyleActive, mindEditorQuickStyles, mindEditorShapeOptions } from "../../ui/formatting/quick";
import type { MindShapeOption } from "../../ui/formatting/types";
import type { MindEditorQuickStyleContext } from "./types";
import "./quick.css";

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
const activeStyle = computed(() => styles.value.find(style => mindEditorQuickStyleActive(style, current.value))?.value ?? null);
const outlines = computed(() => shapes.value.map(option => ({ ...option, value: option.shape ?? "default" })));

/** @param value - Style key. @returns The current theme's matching preview and patch. */
function styleFor(value: string) { return styles.value.find(style => style.value === value)!; }
/** @param value - Shape key. @returns The matching outline including the inherited shape. */
function shapeFor(value: string) { return outlines.value.find(option => option.value === value)!; }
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
    <QuirePresetGallery :label="t('quickStyles')" :items="styles" :model-value="activeStyle" :disabled="scope.disabled"
      :max-columns="3" min-item-width="64px" @select="apply(styleFor($event).patch)">
      <template #preview="{ item }">
        <span class="qk-mind-quick-style__chip" :style="{ background: styleFor(item.value).preview.fill,
          color: styleFor(item.value).preview.color, borderColor: styleFor(item.value).preview.border ?? 'transparent' }">{{ t('topicSample') }}</span>
      </template>
    </QuirePresetGallery>
    <QuirePresetGallery :label="t('shape')" :items="outlines" :model-value="current.shape ?? 'default'"
      :disabled="scope.disabled" presentation="icons" :max-columns="5" @select="apply({ shape: shapeFor($event).shape ?? null })">
      <template #preview="{ item }">
        <svg viewBox="0 0 28 18" width="28" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"
          :stroke-dasharray="item.value === 'default' ? '3 2' : undefined"><path :d="silhouette(shapeFor(item.value))" /></svg>
      </template>
    </QuirePresetGallery>
    <QuireButton size="sm" variant="ghost" color="neutral" class="qk-mind-quick-style__more" :disabled="scope.disabled" @click="more">{{ t('moreFormat') }}</QuireButton>
  </section>
</template>
