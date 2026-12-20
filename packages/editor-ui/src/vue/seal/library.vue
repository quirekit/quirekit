<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from "vue";
import type { QuireKitMenuEntry } from "@quirekit/ui";
import { QuireButton, QuireEmptyState, QuireIcon, QuireIconButton, QuireMenu, QuirePresetGallery } from "@quirekit/ui/vue";
import type { SealLibraryItem } from "@quirekit/seal";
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
const zh = computed(() => props.locale === "zh-CN");
const byId = computed(() => new Map(props.items.map(item => [item.id, item])));
const gallery = computed(() => props.items.map(item => {
  const kind = item.kind === "seal" ? (zh.value ? "印章" : "Seal") : (zh.value ? "签名" : "Signature");
  const extra = props.describe?.(item);
  return { value: item.id, label: item.name, description: extra ? `${kind} · ${extra}` : kind };
}));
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
  const item = byId.value.get(id);
  const extra = item ? props.itemActions?.(item) ?? [] : [];
  return [
    { value: "edit", label: zh.value ? "编辑" : "Edit", icon: "edit" },
    ...extra.map(action => ({ value: "host:" + action.value, label: action.label, disabled: action.disabled })),
    { value: "remove", label: zh.value ? "删除" : "Delete", icon: "trash", tone: "danger" as const }
  ];
}

/** @param id - Library identity. @param value - Chosen menu row. */
function choose(id: string, value: string): void {
  const item = byId.value.get(id);
  if (!item) return;
  if (value === "edit") emit("edit", item);
  else if (value === "remove") emit("remove", item);
  else if (value.startsWith("host:")) emit("action", item, value.slice(5));
}

/** @param id - Clicked or activated card. */
function pick(id: string): void {
  const item = byId.value.get(id);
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
      <QuireButton variant="outline" size="sm" @click="emit('create', 'signature')">{{ zh ? "创建签名" : "Create signature" }}</QuireButton>
      <QuireButton variant="outline" size="sm" @click="emit('create', 'seal')">{{ zh ? "制作印章" : "Make seal" }}</QuireButton>
    </div>
    <slot name="controls" />
    <QuirePresetGallery :label="zh ? '我的签名与印章' : 'My signatures and seals'" :items="gallery" :model-value="selected ?? null"
      min-item-width="112px" :max-columns="2" item-draggable @select="pick" @item-dragstart="drag">
      <template #preview="{ item }"><img class="qk-editor-seal-library__image" :src="previews.get(item.value)?.url" alt="" draggable="false" /></template>
      <template #actions="{ item }">
        <QuireMenu :items="menu(item.value)" @select="choose(item.value, $event)">
          <template #trigger>
            <QuireIconButton :label="zh ? `${item.label}的操作` : `Actions for ${item.label}`" size="xs" variant="ghost"><QuireIcon name="moreHorizontal" /></QuireIconButton>
          </template>
        </QuireMenu>
      </template>
      <template #empty><QuireEmptyState :title="zh ? '还没有签名或印章，先创建一个。' : 'No signatures or seals yet.'" size="sm" /></template>
    </QuirePresetGallery>
  </section>
</template>
