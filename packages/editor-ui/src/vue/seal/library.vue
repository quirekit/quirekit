<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from "vue";
import { QuireButton, QuireIcon, QuireIconButton, QuireTag } from "@quirekit/ui/vue";
import type { SealLibraryItem } from "@quirekit/seal";
import { editorSealLibraryDragType } from "./drag";

const props = defineProps<{
  /** Saved signatures and seals. */ items: readonly SealLibraryItem[];
  /** Product language. */ locale: string;
  /** Selected item, highlighted. */ selected?: string | undefined;
  /** MIME type for the host's drop operation. */ dragType?: string | undefined;
}>();
const emit = defineEmits<{
  /** An item was clicked. */ pick: [item: SealLibraryItem];
  /** An item's delete button was pressed. */ remove: [item: SealLibraryItem];
  /** A create button was pressed. */ create: [kind: "signature" | "seal"];
  /** An item's edit button was pressed. */ edit: [item: SealLibraryItem];
}>();
defineSlots<{
  /** Optional controls that apply to the entire library, such as a certificate source. */ controls?(): unknown;
  /** Extra status or actions below an item, such as a binding. */ status?(props: { item: SealLibraryItem }): unknown;
}>();
const zh = computed(() => props.locale === "zh-CN");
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

/** @param event - Drag start. @param item - Item dragged. */
function drag(event: DragEvent, item: SealLibraryItem): void {
  event.dataTransfer?.setData(props.dragType ?? editorSealLibraryDragType, item.id);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "copy";
}
</script>

<template>
  <section class="qk-editor-seal-library">
    <h3>{{ zh ? "我的签名与印章" : "My signatures and seals" }}</h3>
    <div class="qk-editor-seal-library__actions">
      <QuireButton variant="outline" size="sm" @click="emit('create', 'signature')">{{ zh ? "创建签名" : "Create signature" }}</QuireButton>
      <QuireButton variant="outline" size="sm" @click="emit('create', 'seal')">{{ zh ? "制作印章" : "Make seal" }}</QuireButton>
    </div>
    <slot name="controls" />
    <p v-if="!items.length" class="qk-editor-seal-library__empty">{{ zh ? "还没有签名或印章，先创建一个。" : "No signatures or seals yet." }}</p>
    <ul v-else class="qk-editor-seal-library__items" :aria-label="zh ? '我的签名与印章' : 'My signatures and seals'">
      <li v-for="item in items" :key="item.id" :data-selected="selected === item.id ? '' : undefined">
        <button type="button" class="qk-editor-seal-library__item" draggable="true" :aria-pressed="selected === item.id"
          :title="zh ? `${item.name}，可点击或拖入` : `${item.name}: click or drag`"
          @click="emit('pick', item)" @dragstart="drag($event, item)">
          <img :src="previews.get(item.id)?.url" alt="" />
          <span class="qk-editor-seal-library__name">{{ item.name }}</span>
          <QuireTag size="sm">{{ item.kind === "seal" ? (zh ? "印章" : "Seal") : (zh ? "签名" : "Signature") }}</QuireTag>
        </button>
        <div class="qk-editor-seal-library__tools">
          <QuireIconButton :label="zh ? '编辑' : 'Edit'" size="xs" @click="emit('edit', item)"><QuireIcon name="edit" /></QuireIconButton>
          <QuireIconButton :label="zh ? '删除' : 'Delete'" size="xs" @click="emit('remove', item)"><QuireIcon name="close" /></QuireIconButton>
        </div>
        <slot name="status" :item="item" />
      </li>
    </ul>
  </section>
</template>

<style>
.qk-editor-seal-library { display: grid; gap: 8px; font: 12px/1.45 var(--qk-type-compact-font-family); color: var(--qk-color-text-primary); }
.qk-editor-seal-library h3 { margin: 0; font-size: 13px; font-weight: 600; }
.qk-editor-seal-library__empty { margin: 0; color: var(--qk-color-text-secondary); }
.qk-editor-seal-library__items { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; }
.qk-editor-seal-library__items > li { position: relative; display: grid; gap: 4px; padding: 4px; border: 1px solid var(--qk-color-border-subtle); border-radius: var(--qk-radius-control); }
.qk-editor-seal-library__items > li[data-selected] { border-color: var(--qk-color-action-primary); }
.qk-editor-seal-library__item { display: grid; justify-items: center; gap: 4px; width: 100%; padding: 6px 4px; border: 0; background: none; color: inherit; font: inherit; cursor: grab; }
.qk-editor-seal-library__item:hover { background: var(--qk-color-surface-hover); border-radius: var(--qk-radius-control); }
.qk-editor-seal-library__item img { width: 64px; height: 44px; object-fit: contain; pointer-events: none; }
.qk-editor-seal-library__name { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.qk-editor-seal-library__tools { display: flex; position: absolute; top: 2px; right: 2px; }
.qk-editor-seal-library__actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
</style>
