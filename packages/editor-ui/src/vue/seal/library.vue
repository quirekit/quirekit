<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from "vue";
import type { QuireKitMenuEntry } from "@quirekit/ui";
import { QuireButton, QuireEmptyState, QuireIcon, QuireIconButton, QuireMenu, QuirePresetGallery } from "@quirekit/ui/vue";
import type { SealLibraryItem } from "@quirekit/seal";
import { editorSealGallery } from "../../controls/seal/gallery";
import { editorSealLibraryDragType } from "./drag";
import type { EditorSealLibraryAction } from "./types";
import "./styles.css";

const props = defineProps<{
  /** Saved signatures and seals. */ items: readonly SealLibraryItem[];
  /** Product language. */ locale: string;
  /** Selected item, highlighted. */ selected?: string | undefined;
  /** MIME type for the host's drop operation. */ dragType?: string | undefined;
  /** Extra state shown under an item's name, such as its certificate binding. */ describe?: ((item: SealLibraryItem) => string | undefined) | undefined;
  /** Host actions added to an item's menu after editing. */ itemActions?: ((item: SealLibraryItem) => readonly EditorSealLibraryAction[]) | undefined;
}>();
const emit = defineEmits<{
  /** An item was clicked. */ pick: [item: SealLibraryItem];
  /** An item's delete action was chosen. */ remove: [item: SealLibraryItem];
  /** A create button was pressed. */ create: [kind: "signature" | "seal"];
  /** An item's edit action was chosen. */ edit: [item: SealLibraryItem];
  /** A host action from `itemActions` was chosen. */ action: [item: SealLibraryItem, value: string];
}>();
defineSlots<{
  /** Optional controls that apply to the entire library, such as a certificate source. */ controls?(): unknown;
}>();
const gallery = computed(() => editorSealGallery(props.locale, props.items, props.describe));
let urls = new Map<string, { readonly png: Uint8Array; readonly url: string }>();

/** Object URLs of the item images, kept while the items stay. */
const previews = computed(() => {
  const next = new Map<string, { readonly png: Uint8Array; readonly url: string }>();
  for (const item of props.items) {
    const previous = urls.get(item.id);
    next.set(item.id, previous?.png === item.png ? previous : { png: item.png, url: URL.createObjectURL(new Blob([item.png.slice()], { type: "image/png" })) });
  }
  return next;
});
watch(previews, next => { for (const [id, entry] of urls) if (next.get(id) !== entry) URL.revokeObjectURL(entry.url); urls = new Map(next); }, { immediate: true });
onBeforeUnmount(() => { for (const entry of urls.values()) URL.revokeObjectURL(entry.url); });

/** @param id - Library identity. @returns Edit, host actions and delete, in menu order. */
function menu(id: string): QuireKitMenuEntry[] {
  const item = gallery.value.byId.get(id);
  return gallery.value.menu(item ? props.itemActions?.(item) : []);
}

/** @param id - Library identity. @param value - Chosen menu row. */
function choose(id: string, value: string): void {
  const item = gallery.value.byId.get(id);
  if (!item) return;
  if (value === "edit") emit("edit", item);
  else if (value === "remove") emit("remove", item);
  else if (value.startsWith("host:")) emit("action", item, value.slice(5));
}

/** @param id - Clicked or activated card. */
function pick(id: string): void {
  const item = gallery.value.byId.get(id);
  if (item) emit("pick", item);
}

/** @param event - Drag start on a card. @param id - Item dragged. */
function drag(event: DragEvent, id: string): void {
  event.dataTransfer?.setData(props.dragType ?? editorSealLibraryDragType, id);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "copy";
}
</script>

<template>
  <section class="qk-editor-seal-library qk-layout-stack">
    <div class="qk-editor-seal-library__actions qk-layout-field">
      <QuireButton variant="outline" size="sm" @click="emit('create', 'signature')">{{ gallery.signature }}</QuireButton>
      <QuireButton variant="outline" size="sm" @click="emit('create', 'seal')">{{ gallery.seal }}</QuireButton>
    </div>
    <slot name="controls" />
    <QuirePresetGallery :label="gallery.label" :items="gallery.cards" :model-value="selected ?? null"
      min-item-width="112px" :max-columns="2" item-draggable @select="pick" @item-dragstart="drag">
      <template #preview="{ item }"><img class="qk-editor-seal-library__image" :src="previews.get(item.value)?.url" alt="" draggable="false" /></template>
      <template #actions="{ item }">
        <QuireMenu :items="menu(item.value)" @select="choose(item.value, $event)">
          <template #trigger>
            <QuireIconButton :label="gallery.title(item.label)" size="xs" variant="ghost"><QuireIcon name="moreHorizontal" /></QuireIconButton>
          </template>
        </QuireMenu>
      </template>
      <template #empty><QuireEmptyState :title="gallery.empty" size="sm" /></template>
    </QuirePresetGallery>
  </section>
</template>
