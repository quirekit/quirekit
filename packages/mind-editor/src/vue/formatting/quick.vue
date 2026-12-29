<script setup lang="ts">
import { computed, shallowRef, watch } from "vue";
import { QuirePresetGallery, QuireButton, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { MindMapFormatting, MindMapStylePatch } from "@quirekit/mind-map";
import { useMindEditorMessages } from "../messages";
import { mindQuickChoices, mindEditorShapePath } from "../../ui/formatting/quick";
import type { MindEditorQuickStyleContext } from "./types";
import "./quick.css";

const { t } = useMindEditorMessages();
const props = defineProps<{ /** Public toolbar popup and host context. */ scope: QuireKitToolbarRendererScope }>();
const context = computed(() => props.scope.context as MindEditorQuickStyleContext);
const choices = computed(() => mindQuickChoices(context.value.appearance, t));
const current = shallowRef<MindMapFormatting>({});
/** Re-reads the selection's explicit formatting for the pressed states. */
function read(): void {
  if (context.value.state.busy || context.value.state.composing) return;
  try { current.value = context.value.editor.getFormatting(); } catch (reason) { context.value.report(reason); }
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
watch([() => context.value.version, () => context.value.state.selectionVersion,
  () => context.value.state.busy, () => context.value.state.composing], read, { immediate: true });
/** @param patch - Fields applied together to the selected topics. */
async function apply(patch: MindMapStylePatch): Promise<void> {
  const owner = context.value.editor;
  if (props.scope.disabled) return;
  try { await owner.format(patch); } catch (reason) { context.value.report(reason); }
}
/** Opens the full format panel for fields the picker leaves out. */
function more(): void { props.scope.execute("panel"); props.scope.setExpanded(false); }
</script>

<template>
  <section class="qk-mind-quick-style" :aria-label="t('formatTopic')">
    <QuirePresetGallery :label="t('quickStyles')" :items="choices.styles" :model-value="choices.activeStyle(current)" :disabled="scope.disabled"
      :max-columns="3" min-item-width="64px" @select="apply(choices.styleFor($event).patch)">
      <template #preview="{ item }">
        <span class="qk-mind-quick-style__chip" :style="{ background: choices.styleFor(item.value).preview.fill,
          color: choices.styleFor(item.value).preview.color, borderColor: choices.styleFor(item.value).preview.border ?? 'transparent' }">{{ t('topicSample') }}</span>
      </template>
    </QuirePresetGallery>
    <QuirePresetGallery :label="t('shape')" :items="choices.outlines" :model-value="current.shape ?? 'default'"
      :disabled="scope.disabled" presentation="icons" :max-columns="5" @select="apply({ shape: choices.shapeFor($event).shape ?? null })">
      <template #preview="{ item }">
        <svg viewBox="0 0 28 18" width="28" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"
          :stroke-dasharray="item.value === 'default' ? '3 2' : undefined"><path :d="mindEditorShapePath(choices.shapeFor(item.value))" /></svg>
      </template>
    </QuirePresetGallery>
    <QuireButton size="sm" variant="ghost" color="neutral" class="qk-mind-quick-style__more" :disabled="scope.disabled" @click="more">{{ t('moreFormat') }}</QuireButton>
  </section>
</template>
