<script setup lang="ts">
import { computed } from "vue";
import { PaintFillSettings, PaintOutlineSettings, PaintShadowSettings } from "@quirekit/editor-ui/vue/paint-settings";
import type { TextEffectChange } from "@quirekit/extension-text-style";
import { QuireInspectorSection } from "@quirekit/ui/vue";
import type { ClassicEditorLocale } from "@classic/types";
import type { TextPanelMessage } from "../types";
import { wordArtFillKinds, writeWordArtFill, writeWordArtOutline, type WordArtPaint } from "./word-art";
const props = defineProps<{
  /** Language of the labels. */
  locale: ClassicEditorLocale;
  /** Whether editing is blocked. */
  disabled: boolean;
  /** Paint of the selected text; a part is undefined when it differs. */
  value: WordArtPaint;
  /** Accent colors of the document. */
  theme: readonly string[];
  /** Localized copy. */
  message: (key: TextPanelMessage) => string;
}>();
defineEmits<{
  /** Changed part of the effect. */
  change: [change: TextEffectChange];
}>();
const options = computed(() => ({ kinds: wordArtFillKinds, theme: props.theme }));
</script>
<template>
  <QuireInspectorSection :title="message('wordArt')"><div class="qk-layout-form">
    <PaintFillSettings :locale="locale" :value="value.fill" :options="options" :disabled="disabled" @change="$emit('change', { fill: writeWordArtFill($event) })" />
    <PaintOutlineSettings :locale="locale" :value="value.outline" :disabled="disabled" @change="$emit('change', { outline: writeWordArtOutline($event) })" />
    <PaintShadowSettings :locale="locale" :value="value.shadow" :disabled="disabled" @change="$emit('change', { shadow: $event })" />
  </div></QuireInspectorSection>
</template>
