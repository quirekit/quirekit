<script setup lang="ts">
import { computed } from "vue";
import type { StorageEntry } from "@quirekit/storage";
import { QuireBreadcrumb, QuireButton, QuireEmptyState, QuireFileIcon, QuireIcon, QuireIconButton, QuireListbox, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";
import { formatStorageSize, formatStorageTime } from "../format.js";
import { storageMessages } from "../messages/index.js";
import type { StorageListing } from "./listing.js";

/** Inputs of the file list. */
interface Props {
  /** Folder contents. */
  readonly listing: StorageListing;
  /** Connection name shown as the root. */
  readonly root: string;
  /** Accepted file extensions with leading dots; other files are shown but cannot be chosen. */
  readonly accept: readonly string[];
  /** Interface locale. */
  readonly locale: string;
}

const props = defineProps<Props>();
/** Path of the chosen file. */
const selected = defineModel<string | undefined>("selected");
const emit = defineEmits<{
  /** The user asked to see a folder. */ navigate: [path: string];
  /** The user confirmed a file directly. */ submit: [];
  /** The user wants to change the connection. */ edit: [];
}>();
const text = computed(() => storageMessages(props.locale));
const paths = computed(() => new Map(props.listing.entries.value.map(entry => [entry.path, entry])));
const items = computed(() => props.listing.entries.value.map(entry => ({
  value: entry.path, label: entry.name, disabled: entry.kind === "file" && !accepted(entry.name)
})));
const crumbs = computed(() => {
  const segments = props.listing.path.value.split("/").filter(Boolean);
  // The current folder is plain text; its ancestors are links handled by the dialog.
  return [props.root, ...segments].map((label, index) => ({
    key: segments.slice(0, index).join("/"), label, ...(index === segments.length ? {} : { href: "#" })
  }));
});

/**
 * @param name - File name.
 * @returns Whether the host can open it.
 */
function accepted(name: string): boolean {
  return props.accept.length === 0 || props.accept.some(extension => name.toLowerCase().endsWith(extension.toLowerCase()));
}

/**
 * @param entry - Listed file.
 * @returns Modification time and size, as far as the storage reports them.
 */
function details(entry: StorageEntry | undefined): string {
  if (entry === undefined || entry.kind === "directory") return "";
  return [entry.modified === undefined ? "" : formatStorageTime(entry.modified, props.locale),
    entry.size === undefined ? "" : formatStorageSize(entry.size, props.locale)].filter(Boolean).join(" · ");
}

/** @param path - Activated entry; folders open at once, files become the selection. */
function activate(path: string): void {
  if (paths.value.get(path)?.kind === "directory") emit("navigate", path);
  else selected.value = path;
}
</script>

<template>
  <div class="storage-browser">
    <div class="qk-layout-row storage-browser__bar">
      <QuireBreadcrumb class="storage-browser__path" :items="crumbs" :max-items="4"
        @navigate="(item, event) => { event.preventDefault(); emit('navigate', item.key); }" />
      <slot name="actions" />
      <QuireTooltipRoot>
        <QuireTooltipTrigger as-child>
          <QuireIconButton size="sm" :label="text.refresh" :busy="listing.loading.value" @click="emit('navigate', listing.path.value)"><QuireIcon name="refreshCw" /></QuireIconButton>
        </QuireTooltipTrigger>
        <QuireTooltipContent :content="text.refresh" />
      </QuireTooltipRoot>
      <QuireTooltipRoot>
        <QuireTooltipTrigger as-child>
          <QuireIconButton size="sm" :label="text.edit" @click="emit('edit')"><QuireIcon name="settings" /></QuireIconButton>
        </QuireTooltipTrigger>
        <QuireTooltipContent :content="text.edit" />
      </QuireTooltipRoot>
    </div>
    <slot name="top" />
    <slot v-if="listing.error.value && listing.entries.value.length === 0" name="error" />
    <div v-else class="storage-browser__list" @dblclick="selected && emit('submit')">
      <p v-if="listing.loading.value && items.length === 0" class="qk-layout-note storage-browser__state" role="status">{{ text.loading }}</p>
      <QuireEmptyState v-else-if="items.length === 0" class="storage-browser__state" size="sm" :description="text.empty" />
      <QuireListbox max-height="none" v-else :model-value="selected ? [selected] : []" :items="items" :label="text.files" hide-label density="compact" @select="activate">
        <template #item="{ item, disabled }">
          <span class="storage-entry" :class="{ 'storage-entry--disabled': disabled }">
            <QuireIcon v-if="paths.get(item.value)?.kind === 'directory'" name="folder" :size="20" class="storage-entry__icon" />
            <QuireFileIcon v-else :name="item.label" :size="16" class="storage-entry__icon" />
            <span class="storage-entry__name">{{ item.label }}</span>
            <span class="storage-entry__details qk-layout-caption">{{ details(paths.get(item.value)) }}</span>
          </span>
        </template>
      </QuireListbox>
      <QuireButton v-if="listing.cursor.value" class="storage-browser__more" size="sm" :busy="listing.loading.value" @click="listing.more">{{ text.more }}</QuireButton>
      <p v-else-if="listing.incomplete.value" class="qk-layout-note">{{ text.incomplete }}</p>
    </div>
  </div>
</template>
