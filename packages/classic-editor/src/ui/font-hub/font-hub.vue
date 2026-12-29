<script setup lang="ts">
import { EditorFontHubTabs, EditorToolDialog } from "@quirekit/editor-ui/vue";
import { QuireToaster, createQuireKitToaster } from "@quirekit/ui/vue";
import { editorFontHubNavigation, editorFontHubSurface } from "@quirekit/editor-ui/controls";
import { computed, onUnmounted, provide, ref, toRef, watch } from "vue";
import { fontHubToasterKey } from "./notifications";
import type {
  ClassicEditorFontHubMessageKey,
  ClassicEditorFontHubProps,
  ClassicEditorText,
  ClassicEditorWebFontSource
} from "@classic/types";
import {
  resolveBuiltinClassicEditorMessage,
  resolveClassicEditorText
} from "@classic/localization";
import { useClassicEditorOverlay } from "@classic/shell/overlays/registry";
import CatalogView from "./catalog/view.vue";
import ImportedView from "./imported/view.vue";
import SourcesView from "./sources/view.vue";
import { resolveClassicFontScriptFilterOptions } from "./font-preview";
import { useClassicFontHub, type ClassicFontHubView } from "./use-font-hub";

/** Controlled visibility events emitted by the public Font Hub. */
interface ClassicEditorFontHubEmits {
  /** Requests a controlled visibility change. */
  (event: "update:open", value: boolean): void;
}

const props = defineProps<ClassicEditorFontHubProps>();
const emit = defineEmits<ClassicEditorFontHubEmits>();
const open = toRef(props, "open");
const toaster = createQuireKitToaster({ placement: "bottom-end", duration: 3000, max: 1 });
provide(fontHubToasterKey, toaster);
watch(open, (visible) => { if (!visible) toaster.remove(); });
onUnmounted(() => toaster.remove());
const overlayVisibility = computed({
  get: () => props.open,
  set: (value: boolean) => emit("update:open", value)
});
const overlay = useClassicEditorOverlay(
  "font-hub",
  overlayVisibility,
  props.themeRoot?.ownerDocument,
  { resolveRoot: () => props.themeRoot },
  { dismissOnEscape: () => false, dismissOnOutsidePointer: () => false }
);
const popupProps = computed(() => ({
  style: props.themeVariables,
  lang: props.locale,
  ...overlay.ownerAttributes
}));
const connecting = ref(false);
const library = computed(() => props.library);

/**
 * Resolves one built-in or host-overridden Hub message.
 *
 * @param key - Stable public Hub copy slot.
 * @returns Visible copy for the active locale.
 */
function message(key: ClassicEditorFontHubMessageKey): string {
  return props.messages?.[key]
    ?? resolveBuiltinClassicEditorMessage(props.locale, key);
}

/**
 * Resolves source-contributed text in the active product locale.
 *
 * @param value - Language-neutral or bundled bilingual copy.
 * @returns Visible localized text.
 */
function text(value: ClassicEditorText): string {
  return resolveClassicEditorText(value, props.locale);
}

/**
 * Resolves one source label without depending on a provider implementation.
 *
 * @param source - Configured source adapter.
 * @returns Localized visible label.
 */
function sourceLabel(source: ClassicEditorWebFontSource): string {
  return text(source.label);
}

const hub = useClassicFontHub(open, library, message, sourceLabel);
const editing = computed(() => Boolean(hub.sourceSettings.source.value || connecting.value));
watch([open, hub.activeView, library], ([visible, view, current], [, , previous]) => {
  if (!visible || view !== "sources" || current !== previous) {
    hub.sourceSettings.close();
    connecting.value = false;
  }
});
const navigation = computed(() => editorFontHubNavigation(
  props.locale === "zh-CN", hub.importedFamilies.value.length, hub.sources.value.length, message
));
const activeView = computed({
  get: () => hub.activeView.value,
  set: (value: string | undefined) => {
    if (isClassicFontHubView(value)) hub.selectView(value);
  }
});
const scriptFilterOptions = computed(() => [{
  label: message("allLanguages"),
  value: "all"
}, ...resolveClassicFontScriptFilterOptions(props.locale).map((option) => ({
  label: option.label,
  value: option.value
}))]);
watch(() => props.open, overlay.setVisible, { immediate: true });

/**
 * Reports whether a Tabs value belongs to the Font Hub's closed view set.
 *
 * @param value - Candidate Tabs value.
 * @returns Whether the value is a Font Hub view.
 */
function isClassicFontHubView(value: string | undefined): value is ClassicFontHubView {
  return value === "catalog" || value === "imported" || value === "sources";
}

/**
 * Mirrors public dialog visibility into controlled product state.
 *
 * @param value - Next modal visibility.
 */
function updateOpen(value: boolean): void {
  overlay.setVisible(value);
}
</script>

<template>
  <EditorToolDialog
    :open="open"
    :title="navigation.title"
    v-bind="themeRoot ? { themeRoot } : {}"
    :surface-class="editorFontHubSurface.className"
    :size="editorFontHubSurface.size"
    :height="editorFontHubSurface.height"
    :close-on-interact-outside="editorFontHubSurface.maskClosable"
    :close-on-escape="!editing"
    @update:open="updateOpen"
  >
    <EditorFontHubTabs v-bind="popupProps" v-model="activeView" :navigation="navigation" v-slot="{ item }">
      <CatalogView
        v-if="item.value === 'catalog'"
        :hub="hub"
        :locale="locale"
        :message="message"
        :popup-props="popupProps"
        :script-filter-options="scriptFilterOptions"
      />
      <ImportedView
        v-else-if="item.value === 'imported'"
        :popup-props="popupProps"
        :hub="hub"
        :locale="locale"
        :message="message"
      />
      <SourcesView
        v-else
        :hub="hub"
        :library="library"
        :locale="locale"
        :message="message"
        :source-label="sourceLabel"
        :text="text"
        :popup-props="popupProps"
        v-model:connecting="connecting"
      />
    </EditorFontHubTabs>
    <QuireToaster :toaster="toaster" />
  </EditorToolDialog>
</template>
