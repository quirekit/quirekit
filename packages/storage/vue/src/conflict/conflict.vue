<script setup lang="ts">
import { computed } from "vue";
import { QuireButton, QuireDescriptions, QuireDialogContent, QuireDialogRoot, QuireLocaleProvider } from "@quirekit/ui/vue";
import { formatStorageSize, formatStorageTime } from "../format.js";
import { storageMessages } from "../messages/index.js";
import type { StorageConflictChoice, StorageConflictProps } from "./types.js";

const props = withDefaults(defineProps<StorageConflictProps>(), { locale: "en", busy: false, errorText: "" });
const emit = defineEmits<{
  /** The user decided. The dialog stays open until the host unmounts it. */ choose: [choice: StorageConflictChoice];
  /** The user returns to the document without saving. */ close: [];
}>();
const text = computed(() => storageMessages(props.locale));
const facts = computed(() => [
  { key: "name", label: text.value.fileName, value: props.fileName },
  ...(props.current?.modified === undefined ? [] : [{ key: "modified", label: text.value.remoteModified, value: formatStorageTime(props.current.modified, props.locale) }]),
  ...(props.current?.size === undefined ? [] : [{ key: "size", label: text.value.remoteSize, value: formatStorageSize(props.current.size, props.locale) }])
]);
</script>

<template>
  <QuireLocaleProvider :locale="locale.startsWith('zh') ? 'zh-CN' : 'en'">
    <QuireDialogRoot :open="true" :close-on-interact-outside="false" @update:open="!$event && emit('close')">
      <QuireDialogContent :title="current ? text.conflictTitle : text.missingTitle" size="small" height="auto" :busy="busy" :error-text="errorText" data-qk-not-prose>
        <div class="qk-layout-panel">
          <p class="storage-text">{{ current ? text.conflictHint : text.missingHint }}</p>
          <QuireDescriptions :items="facts" :columns="1" />
        </div>
        <template #footer>
          <template v-if="current">
            <QuireButton class="storage-conflict__risky" color="danger" variant="text" :disabled="busy" @click="emit('choose', 'overwrite')">{{ text.overwrite }}</QuireButton>
            <QuireButton variant="soft" :disabled="busy" @click="emit('choose', 'open-latest')">{{ text.openLatest }}</QuireButton>
          </template>
          <QuireButton v-else variant="soft" :disabled="busy" @click="emit('choose', 'recreate')">{{ text.recreate }}</QuireButton>
          <QuireButton color="primary" variant="solid" :disabled="busy" @click="emit('choose', 'save-copy')">{{ text.saveCopy }}</QuireButton>
        </template>
      </QuireDialogContent>
    </QuireDialogRoot>
  </QuireLocaleProvider>
</template>
