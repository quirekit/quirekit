<script setup lang="ts">
import { computed } from "vue";
import { QuireBreadcrumb, QuireButton, QuireEmptyState, QuireFileIcon, QuireIcon, QuireIconButton, QuireListbox, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";
import { projectStorageEntries, storageBreadcrumbs, storageEntryDetails, storageMessages } from "@quirekit/storage/workspace";
import type { StorageListing } from "@quirekit/storage/workspace";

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
const rows = computed(() => projectStorageEntries(props.listing.entries.value, props.accept));
const crumbs = computed(() => storageBreadcrumbs(props.root, props.listing.path.value));

/** @param path - Activated entry; folders open at once, files become the selection. */
function activate(path: string): void {
  if (rows.value.paths.get(path)?.kind === "directory") emit("navigate", path);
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
      <p v-if="listing.loading.value && rows.items.length === 0" class="qk-layout-note storage-browser__state" role="status">{{ text.loading }}</p>
      <QuireEmptyState v-else-if="rows.items.length === 0" class="storage-browser__state" size="sm" :description="text.empty" />
      <QuireListbox max-height="none" v-else :model-value="selected ? [selected] : []" :items="rows.items" :label="text.files" hide-label density="compact" @select="activate">
        <template #item="{ item, disabled }">
          <span class="storage-entry" :class="{ 'storage-entry--disabled': disabled }">
            <QuireIcon v-if="rows.paths.get(item.value)?.kind === 'directory'" name="folder" :size="20" class="storage-entry__icon" />
            <QuireFileIcon v-else :name="item.label" :size="16" class="storage-entry__icon" />
            <span class="storage-entry__name">{{ item.label }}</span>
            <span class="storage-entry__details qk-layout-caption">{{ storageEntryDetails(rows.paths.get(item.value),locale) }}</span>
          </span>
        </template>
      </QuireListbox>
      <QuireButton v-if="listing.cursor.value" class="storage-browser__more" size="sm" :busy="listing.loading.value" @click="listing.more">{{ text.more }}</QuireButton>
      <p v-else-if="listing.incomplete.value" class="qk-layout-note">{{ text.incomplete }}</p>
    </div>
  </div>
</template>
