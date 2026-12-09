<script setup lang="ts">
import { computed } from "vue";
import type { QuireEditor } from "@quirekit/core";
import { readTextEffect, type TextEffect } from "@quirekit/extension-text-style";
import { QuireField, QuireSelect } from "@quirekit/ui/vue";
import type { TextPanelMessage } from "../types";
import { applyWordArtPreset, readWordArtPreset, wordArtPresets, type WordArtPart } from "./word-art";
const props = defineProps<{
  /** Mounted editor. */
  editor: QuireEditor;
  /** Whether editing is blocked. */
  disabled: boolean;
  /** Direct text effect of the selection: null when absent, undefined when mixed. */
  effect: unknown;
  /** Localized copy. */
  message: (key: TextPanelMessage) => string;
}>();
const labels: Readonly<Record<WordArtPart, Readonly<Record<string, TextPanelMessage>>>> = {
  fill: { plain: "wordArtPlain", sunset: "fillSunset", ocean: "fillOcean", none: "fillNone" },
  outline: { plain: "wordArtPlain", thin: "outlineThin", bold: "outlineBold" },
  shadow: { plain: "wordArtPlain", offset: "shadowOffset", soft: "shadowSoft" }
};
const titles: Readonly<Record<WordArtPart, TextPanelMessage>> = { fill: "wordArtFill", outline: "wordArtOutline", shadow: "wordArtShadow" };
const parts = ["fill", "outline", "shadow"] as const;
const current = computed<TextEffect | null | undefined>(() => props.effect === undefined ? undefined : readTextEffect(props.effect) ?? null);
/** @param part - Effect part. @returns Select items, with a custom entry for imported values. */
function items(part: WordArtPart): { value: string; label: string }[] {
  const presets = Object.keys(wordArtPresets[part]).map(name => ({ value: name, label: props.message(labels[part][name]!) }));
  return readWordArtPreset(current.value, part) === "custom" ? [...presets, { value: "custom", label: props.message("wordArtCustom") }] : presets;
}
/** @param part - Effect part. @param preset - Chosen preset. */
function choose(part: WordArtPart, preset: string | null | undefined): void {
  if (preset === null || preset === undefined || preset === "custom" || !props.editor.isEditable) return;
  const next = applyWordArtPreset(current.value, part, preset);
  if (next === null) props.editor.commands.unsetTextEffect();
  else props.editor.commands.setTextEffect(next);
}
</script>
<template>
  <QuireField v-for="part in parts" :key="part" v-slot="{ controlProps }" width="100%" :label="message(titles[part])" :disabled="disabled || typeof editor.commands.setTextEffect !== 'function'">
    <QuireSelect v-bind="controlProps" :label="message(titles[part])" size="sm" width="100%" :model-value="readWordArtPreset(current, part) ?? ''"
      :placeholder="message('mixed')" :items="items(part)" @update:model-value="choose(part, $event)" />
  </QuireField>
</template>
