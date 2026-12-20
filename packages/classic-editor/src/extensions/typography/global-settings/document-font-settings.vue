<script setup lang="ts">
import { EditorUIFontInput } from "@quirekit/editor-ui/vue";
import {
  resolveBuiltinClassicEditorMessage,
  type BuiltinClassicEditorMessageKey
} from "../../../localization";
import type { ClassicEditorGlobalSettingsPanelState } from "../../../preset/builtin/global-settings";
import { useDocumentFontSettings } from "./use-document-font-settings";

const props = defineProps<{ state: ClassicEditorGlobalSettingsPanelState }>();
const {
  busyTarget,
  errorMessage,
  latinFamily,
  eastAsiaFamily,
  latinOpen,
  eastAsiaOpen,
  latinItems,
  eastAsiaItems,
  commitFamily
} = useDocumentFontSettings(props.state);

/**
 * Resolves product copy in the current panel locale.
 *
 * @param key - Stable built-in message key.
 * @returns Localized visible copy.
 */
function message(key: BuiltinClassicEditorMessageKey): string {
  return resolveBuiltinClassicEditorMessage(props.state.context.locale, key);
}
</script>

<template>
  <div class="qk-classic-editor__document-font-settings">
    <EditorUIFontInput v-model:open="eastAsiaOpen" :label="message('eastAsianFont')" :value="eastAsiaFamily" :options="eastAsiaItems"
      :disabled="!state.context.editor.isEditable || (busyTarget !== null && busyTarget !== 'eastAsia')" :busy="busyTarget === 'eastAsia'"
      @select="commitFamily('eastAsia', $event ?? undefined)" />
    <EditorUIFontInput v-model:open="latinOpen" :label="message('latinFont')" :value="latinFamily" :options="latinItems"
      :disabled="!state.context.editor.isEditable || (busyTarget !== null && busyTarget !== 'latin')" :busy="busyTarget === 'latin'"
      @select="commitFamily('latin', $event ?? undefined)" />
    <p v-if="errorMessage" class="qk-classic-editor__document-font-settings-error" role="alert">
      {{ errorMessage }}
    </p>
  </div>
</template>
