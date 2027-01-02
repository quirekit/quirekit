<script setup lang="ts">
import { classicEmbeddedFileMenu, classicFileKey, classicFileMenu } from "../../product/files";
import { computed, toRef } from "vue";
import type {
  ClassicEditorMenuItemContribution
} from "@classic/types";
import { executeClassicEditorAction } from "../../../runtime/ui/action-catalog";
import { resolveClassicEditorPresentationActionState } from "../../../runtime/ui/presentation/actions";
import type { QuireKitMenuEntry } from "@quirekit/ui";
import { resolveEditorEmbedding } from "@quirekit/editor-ui/workspace";
import { EditorUIFileMenu } from "@quirekit/editor-ui/vue/workspace";
import { useClassicEditorDocumentServices } from "../../composables/use/document-services";
import { useClassicEditorOverlay } from "../../overlays/registry";
import { useClassicEditorShellContributions } from "../../composables/use/shell-contributions";
import type { ClassicEditorShellModel } from "../../types";

/** Reactive inputs required by the document product menu. */
interface ClassicEditorProductMenuProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
}

const props = defineProps<ClassicEditorProductMenuProps>();
const { message, select, text } = useClassicEditorShellContributions(
  toRef(props, "model")
);
const documentServices = useClassicEditorDocumentServices(toRef(props, "model"));
const documentServiceItems = computed(() => new Map(
  select("document-service").map((item) => [classicFileKey(item), item])
));
const menuItems = computed(() => new Map(
  select("menu-item").filter(item => item.mobile !== false || !props.model.compact).map((item) => [`menu-item:${item.id}`, item])
));
const embedding = computed(() => resolveEditorEmbedding(props.model.options.embedded));
const productMenuOptions = computed(() => classicEmbeddedFileMenu(classicFileMenu(
  [...documentServiceItems.value.values()],
  [...menuItems.value].map(([key, item]) => ({
    order: item.order, menuId: item.menuId, menuLabel: text(item.menuLabel ?? item.label),
    entry: menuItemEntry(key, item)
  })), text
), embedding.value));
const productMenuOverlay = useClassicEditorOverlay("product-menu", undefined, undefined, undefined, { dismissOnEscape: () => false, dismissOnOutsidePointer: () => false });
const { close: closeProductMenu, ownerAttributes } = productMenuOverlay;
const productMenuOpen = computed({
  get: productMenuOverlay.isVisible,
  set: productMenuOverlay.setVisible
});

const contentProps = computed(() => ({ ...ownerAttributes, lang: props.model.context?.locale }));

/**
 * Executes the selected typed document service contribution.
 *
 * @param id - Dropdown key resolved from a registered contribution.
 */
function execute(id: string | number): void {
  closeProductMenu();
  const key = String(id);
  const documentService = documentServiceItems.value.get(key);
  if (documentService !== undefined) {
    void documentServices.execute(documentService);
    return;
  }
  const item = menuItems.value.get(key);
  const context = props.model.context;
  if (item !== undefined && context !== undefined) {
    void executeClassicEditorAction(item.action, context, undefined, "menu");
  }
}

/**
 * Projects one direct-action product menu row.
 *
 * @param key - Collision-free dropdown key.
 * @param item - Registered menu item.
 * @returns Public menu entry with truthful disabled state.
 */
function menuItemEntry(key: string, item: ClassicEditorMenuItemContribution): QuireKitMenuEntry {
  const context = props.model.context;
  return {
    value: key,
    label: text(item.label),
    disabled: context === undefined
      || !resolveClassicEditorPresentationActionState(item.action, context, undefined, "menu").canExecute,
    ...(item.icon === undefined ? {} : { icon: item.icon }),
    shortcut: item.shortcut === undefined ? undefined : text(item.shortcut)
  };
}

</script>

<template>
  <nav
    v-show="model.options.menuBar"
    class="qk-classic-editor__menu-bar qk-control-group"
    :aria-label="message('documentMenus')"
  >
    <EditorUIFileMenu v-if="embedding.fileMenu && (productMenuOptions.length || embedding.fileItems)" :embedding="embedding" v-model:open="productMenuOpen" v-bind="contentProps"
      :trigger-props="ownerAttributes" :items="productMenuOptions" :label="message('fileMenu')"
      :back-label="message('fileMenuBack')" @select="execute" />
  </nav>
</template>
