<script setup lang="ts">
import type { QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import { EditorUIFontField } from "@quirekit/editor-ui/vue";
import { computed } from "vue";
import { returnClassicToolbarFocus } from "@classic/shell/contribution/toolbar/focus";
import { classicFontFieldWidth } from "./targets";
import { localFontAction } from "../../local-fonts/choices";
import type { ClassicFontLibraryToolbarController } from "./types";
const props = defineProps<{ /** Shared toolbar control contract. */ scope: QuireKitToolbarRendererScope }>();
const { busyFamily, context, currentFamilyOptionKey, currentFamilyLabel, fontPickerOptions,
  effectiveFamily, targetLabel, message, selectFontOption, documentStatus, currentLoaderStatus } = props.scope.context as ClassicFontLibraryToolbarController;
const locale = computed(() => context.value.locale);
/**
 * Applies a font and returns typing to the document; the combobox closes before it reports the choice.
 * @param key - Chosen font option.
 * @returns Completion after the font applies.
 */
async function select(key: string | number | null | undefined): Promise<void> {
  await selectFontOption(key);
  if (key !== localFontAction) returnClassicToolbarFocus(context.value);
}
const contentProps = computed(() => ({ class: "qk-classic-editor__font-picker-menu", lang: locale.value, ...props.scope.item.overlayProps?.contentAttributes }));
</script>
<template>
 <EditorUIFontField :scope="scope" kind="family" :width="classicFontFieldWidth" class="qk-classic-editor__font-family-control" control-class="qk-classic-editor__font-family-select" :empty-label="message('noImportedFonts')" :label="`${targetLabel}：${message('fontFamily')}`" :value="currentFamilyOptionKey"
  :placeholder="currentFamilyLabel" :options="fontPickerOptions" :format-state="effectiveFamily.kind" :busy="busyFamily !== ''" :content-props="contentProps"
  :data-font-status="documentStatus?.status" :data-requested-family="documentStatus?.requestedFamily ?? undefined" :data-rendered-family="documentStatus?.renderedFamily ?? undefined" :data-web-font-phase="currentLoaderStatus?.phase"
  @select="select" />
</template>
