<script setup lang="ts">
import type { QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import { EditorUIFontSizeField } from "@quirekit/editor-ui/vue";
import { computed } from "vue";
import {
  resolveBuiltinClassicEditorMessage
} from "@classic/localization";
import type { ClassicEditorToolbarContributionState } from "@classic/types";
import {
  resolveClassicEffectiveFontSize
} from "@classic/extensions/typography/effective-format";
import { returnClassicToolbarFocus } from "@classic/shell/contribution/toolbar/focus";
import { applyClassicFontSize } from "./apply";


/** Inputs for the extension-owned direct font-size control. */
interface ClassicEditorFontSizeProps {
  /** Reactive context state owned by the ribbon widget controller. */
  readonly scope: QuireKitToolbarRendererScope;
}

const props = defineProps<ClassicEditorFontSizeProps>();
const context = computed(() => (props.scope.context as ClassicEditorToolbarContributionState).context);
const locale = computed(() => context.value.locale);
const effectiveSize = computed(() => (
  resolveClassicEffectiveFontSize(context.value.editor)
));
const currentSize = computed<number | null>(() => (
  effectiveSize.value.kind === "single" ? effectiveSize.value.value : null
));
const menuProps = computed(() => ({
  lang: locale.value,
  class: "qk-classic-editor__font-size-menu",
  ...props.scope.item.overlayProps?.contentAttributes
}));

/**
 * Applies one product option through the extension-owned point-size action.
 *
 * @param value - Point size selected in the shared field.
 */
function setSize(value: number): void {
  if (!applyClassicFontSize(props.scope.context as ClassicEditorToolbarContributionState, value)) return;
  props.scope.setExpanded(false);
  // The combobox closes before it reports the choice, so the popup owner sees no edit.
  returnClassicToolbarFocus(context.value);
}

/**
 * Resolves one built-in message in the mounted product locale.
 *
 * @param key - Font-size message key.
 * @returns Localized product copy.
 */
function message(
  key: "fontSize" | "increaseFontSize" | "decreaseFontSize" | "mixed"
): string {
  return resolveBuiltinClassicEditorMessage(locale.value, key);
}
</script>

<template>
  <EditorUIFontSizeField :scope="scope" :locale="locale" :points="currentSize" control-class="qk-classic-editor__font-size-select"
    :label="message('fontSize')" :placeholder="effectiveSize.kind === 'mixed' ? message('mixed') : message('fontSize')"
    :format-state="effectiveSize.kind" :content-props="menuProps" @select="setSize" />
</template>
