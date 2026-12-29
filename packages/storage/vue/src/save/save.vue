<script setup lang="ts">
import { computed, onScopeDispose } from "vue";
import { vueStorageBindings, type VueStorageFields } from "../state.js";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireField, QuireInput, QuireLocaleProvider } from "@quirekit/ui/vue";
import ConfirmDialog from "../conflict/confirm.vue";
import { createStorageSaveSession, storageMessages } from "@quirekit/storage/workspace";
import type { StorageSelection } from "@quirekit/storage/workspace";
import type { StorageSaveProps } from "@quirekit/storage/workspace";
import "../styles.css";

const props = withDefaults(defineProps<StorageSaveProps>(), { accept: () => [], fileName: "", locale: "en", busy: false, errorText: "", saveNotice: "" });
const emit = defineEmits<{
  /** The user confirmed the name. The dialog stays open until the host unmounts it. */ select: [selection: StorageSelection];
  /** Another place is wanted, or this one needs access first: show `StoragePicker` with this name. */ change: [fileName: string];
  /** The user cancelled. */ close: [];
}>();
const text = computed(() => storageMessages(props.locale));
const session = createStorageSaveSession(props, selection => emit("select",selection), name => emit("change",name), vueStorageBindings);
const { name, failure, replacing, locked, location, submit, replace } = session as VueStorageFields<typeof session>;
onScopeDispose(session.dispose);
</script>

<template>
  <QuireLocaleProvider :locale="locale.startsWith('zh') ? 'zh-CN' : 'en'">
    <QuireDialogRoot :open="true" :close-on-interact-outside="false" @update:open="!$event && emit('close')">
      <QuireDialogContent as="form" :title="text.save" size="small" height="auto" :busy="locked" data-qk-not-prose @submit.prevent="submit">
        <div class="qk-layout-panel">
          <QuireField :label="text.fileName" :description="saveNotice">
            <template #default="{ controlProps }">
              <QuireInput v-bind="controlProps" v-model="name" autofocus autocomplete="off" spellcheck="false" />
            </template>
          </QuireField>
          <QuireField :label="text.place">
            <div class="qk-layout-row">
              <span class="storage-save__place">{{ location }}</span>
              <QuireButton size="sm" variant="text" :disabled="locked" @click="emit('change', name)">{{ text.changePlace }}</QuireButton>
            </div>
          </QuireField>
        </div>
        <template #footer>
          <p v-if="failure || errorText" class="storage-picker__error" role="alert">{{ failure || errorText }}</p>
          <QuireButton variant="soft" @click="emit('close')">{{ text.cancel }}</QuireButton>
          <QuireButton type="submit" color="primary" variant="solid" :busy="locked" :disabled="name.trim() === ''">{{ text.saveAction }}</QuireButton>
        </template>
      </QuireDialogContent>
    </QuireDialogRoot>
    <ConfirmDialog v-if="replacing?.entry" :title="text.replaceTitle" :message="text.replaceHint(replacing.entry.name)" :action="text.replace"
      :cancel="text.cancel" @confirm="replace" @close="replacing = undefined" />
  </QuireLocaleProvider>
</template>
