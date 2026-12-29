<script setup lang="ts">
import { computed } from "vue";
import { QuireButton, QuireCollapsible, QuireDescriptions, QuireDialogContent, QuireDialogRoot, QuireFileIcon, QuireLocaleProvider, QuirePopconfirm } from "@quirekit/ui/vue";
import { projectStorageConflict } from "@quirekit/storage/workspace";
import type { StorageConflictChoice, StorageConflictProps } from "@quirekit/storage/workspace";
import "../styles.css";

const props = withDefaults(defineProps<StorageConflictProps>(), { locale: "en", busy: false, errorText: "" });
const emit = defineEmits<{
  /** The user decided. The dialog stays open until the host unmounts it. */ choose: [choice: StorageConflictChoice];
  /** The user returns to the document without saving. */ close: [];
}>();
const view = computed(() => projectStorageConflict(props));
</script>

<template>
  <QuireLocaleProvider :locale="locale.startsWith('zh') ? 'zh-CN' : 'en'">
    <QuireDialogRoot :open="true" :close-on-interact-outside="false" @update:open="!$event && !busy && emit('close')">
      <QuireDialogContent :title="view.title" size="mini" height="auto" :busy="busy" :error-text="errorText" data-qk-not-prose>
        <div class="storage-conflict">
          <div class="storage-conflict__file">
            <QuireFileIcon :name="view.name" :size="28" class="storage-conflict__icon" />
            <div>
              <strong>{{ view.parent ? view.parent + " / " : "" }}{{ view.name }}</strong>
              <p class="storage-conflict__hint">{{ view.hint }}</p>
            </div>
          </div>
          <QuireCollapsible v-if="current" :key="current.version ?? current.path" :title="view.options" :disabled="busy"
            indicator-placement="inline" variant="plain" size="md">
            <QuireDescriptions v-if="view.facts.length" :items="view.facts" :columns="1" />
            <div class="storage-conflict__actions">
              <QuirePopconfirm v-for="item of view.actions" :key="item.choice" :title="item.question" :description="item.warning"
                :confirm-label="item.confirm" :disabled="busy" danger placement="top" @confirm="emit('choose', item.choice)">
                <QuireButton :color="item.choice === 'overwrite' ? 'danger' : 'neutral'" variant="soft" :disabled="busy">{{ item.label }}</QuireButton>
              </QuirePopconfirm>
            </div>
          </QuireCollapsible>
          <QuireDescriptions v-else-if="view.facts.length" :items="view.facts" :columns="1" />
        </div>
        <template #footer>
          <QuireButton v-if="current" variant="soft" :disabled="busy" @click="emit('close')">{{ view.cancel }}</QuireButton>
          <QuireButton v-else variant="soft" :disabled="busy" @click="emit('choose', 'recreate')">{{ view.recreate }}</QuireButton>
          <QuireButton color="primary" variant="solid" :disabled="busy" @click="emit('choose', 'save-copy')">{{ view.primary }}</QuireButton>
        </template>
      </QuireDialogContent>
    </QuireDialogRoot>
  </QuireLocaleProvider>
</template>
