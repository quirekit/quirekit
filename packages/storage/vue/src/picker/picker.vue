<script setup lang="ts">
import { computed, ref } from "vue";
import { resolveStorageText } from "@quirekit/storage";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireEmptyState, QuireField, QuireIcon, QuireInput, QuireListbox, QuireLocaleProvider } from "@quirekit/ui/vue";
import StorageBrowser from "../browse/browser.vue";
import ConfirmDialog from "../conflict/confirm.vue";
import ConnectionFields from "../connect/form.vue";
import { storageMessages } from "../messages/index.js";
import { useStoragePicker } from "./session.js";
import type { StoragePickerProps, StorageSelection } from "./types.js";

const props = withDefaults(defineProps<StoragePickerProps>(), { accept: () => [], fileName: "", locale: "en", busy: false, errorText: "", saveNotice: "" });
const emit = defineEmits<{
  /** The user confirmed a file or a place. The dialog stays open until the host unmounts it. */ select: [selection: StorageSelection];
  /** The user cancelled. */ close: [];
}>();
const locale = computed(() => props.locale);
const text = computed(() => storageMessages(props.locale));
const session = useStoragePicker(props, locale, selection => emit("select", selection), () => emit("close"));
const { current, plugin, listing, form, selected, fileName, replacing, working, failure, ready } = session;
const removing = ref(false);
const folderName = ref<string>();
const locked = computed(() => working.value || props.busy);
const records = computed(() => props.workspace.records.value.map(record => {
  const kind = props.workspace.plugins.find(item => item.id === record.plugin);
  const name = kind === undefined ? "" : resolveStorageText(kind.name, props.locale);
  return { value: record.id, label: record.label, ...(name === "" || name === record.label ? {} : { description: name }) };
}));
const title = computed(() => form.value === undefined ? text.value[props.mode] : form.value.record === undefined ? text.value.addTitle : text.value.edit);
const needsSignIn = computed(() => listing.error.value?.code === "unauthenticated");
const asksBrowser = computed(() => plugin.value?.fields.some(field => field.type === "directory") === true);
const note = computed(() => {
  const capabilities = listing.connection.value?.capabilities;
  if (props.mode === "open" || capabilities === undefined) return "";
  return capabilities.readOnly ? text.value.readOnly : [text.value.guarantees[capabilities.conditionalWrite], props.saveNotice].filter(Boolean).join(props.locale.startsWith("zh") ? "" : " ");
});

/** Creates the named folder and leaves the name field once it exists. */
async function createFolder(): Promise<void> {
  if (await session.createFolder(folderName.value ?? "")) folderName.value = undefined;
}

/** Replaces the file the user has just confirmed. */
function replace(): void {
  const selection = replacing.value;
  replacing.value = undefined;
  if (selection !== undefined) emit("select", selection);
}

/** Removes the connection after the user's confirmation. */
function remove(): void {
  removing.value = false;
  void session.remove();
}
</script>

<template>
  <QuireLocaleProvider :locale="locale.startsWith('zh') ? 'zh-CN' : 'en'">
    <QuireDialogRoot :open="true" :close-on-interact-outside="false" @update:open="!$event && emit('close')">
      <QuireDialogContent as="form" :title="title" size="medium" height="var(--storage-picker-height, 480px)" :busy="locked" :error-text="failure || errorText" class="storage-picker"
        data-qk-not-prose @submit.prevent="ready && !locked && session.submit()">
        <ConnectionFields v-if="form" :form="form" :plugins="workspace.plugins" :locale="locale" :secrets-notice="secretsNotice" :busy="locked" />
        <div v-else-if="current" class="storage-picker__layout">
          <aside class="storage-picker__sidebar">
            <QuireListbox max-height="none" :model-value="[current.id]" :items="records" :label="text.connections" hide-label density="compact" :disabled="busy" @select="session.choose" />
            <QuireButton class="storage-picker__add" size="sm" variant="text" :disabled="locked" @click="session.add">{{ text.add }}</QuireButton>
          </aside>
          <section class="storage-picker__files">
            <StorageBrowser :selected="selected" :listing="listing" :root="current.label" :accept="accept" :locale="locale"
              @update:selected="session.pick" @navigate="session.show($event, true)" @edit="session.edit" @submit="ready && !locked && session.submit()">
              <template v-if="mode === 'save' && listing.connection.value?.capabilities.readOnly === false" #actions>
                <QuireButton size="sm" variant="text" :disabled="locked || folderName !== undefined" @click="folderName = ''">{{ text.newFolder }}</QuireButton>
              </template>
              <template v-if="folderName !== undefined" #top>
                <div class="qk-layout-row">
                  <QuireInput v-model="folderName" class="qk-layout-grow" :aria-label="text.newFolder" :placeholder="text.newFolder" autofocus autocomplete="off"
                    @keydown.enter.prevent="createFolder" @keydown.esc.stop.prevent="folderName = undefined" />
                  <QuireButton variant="soft" :disabled="locked || !folderName.trim()" @click="createFolder">{{ text.create }}</QuireButton>
                  <QuireButton variant="text" @click="folderName = undefined">{{ text.cancel }}</QuireButton>
                </div>
              </template>
              <template #error>
                <QuireEmptyState class="storage-browser__state" :title="text.failed" :description="text.errors[listing.error.value?.code ?? 'unexpected']">
                  <template #actions>
                    <QuireButton v-if="needsSignIn && !asksBrowser" variant="soft" @click="session.edit">{{ text.signIn }}</QuireButton>
                    <QuireButton v-else variant="soft" @click="session.show(listing.path.value, true)">{{ needsSignIn ? text.authorize : text.retry }}</QuireButton>
                  </template>
                </QuireEmptyState>
              </template>
            </StorageBrowser>
            <QuireField v-if="mode === 'save'" :label="text.fileName" :description="note">
              <template #default="{ controlProps }">
                <QuireInput v-bind="controlProps" v-model="fileName" autocomplete="off" spellcheck="false" />
              </template>
            </QuireField>
          </section>
        </div>
        <template #footer>
          <template v-if="form">
            <QuireButton v-if="form.record" class="storage-picker__remove" color="danger" variant="text" :disabled="locked" @click="removing = true">{{ text.remove }}</QuireButton>
            <QuireButton variant="soft" @click="session.back">{{ current ? text.back : text.cancel }}</QuireButton>
            <QuireButton type="submit" color="primary" variant="solid" :busy="working" :disabled="!ready">{{ text.connect }}</QuireButton>
          </template>
          <template v-else>
            <QuireButton variant="soft" @click="emit('close')">{{ text.cancel }}</QuireButton>
            <QuireButton type="submit" color="primary" variant="solid" :busy="locked" :disabled="!ready">{{ mode === 'open' ? text.openAction : text.saveAction }}</QuireButton>
          </template>
        </template>
      </QuireDialogContent>
    </QuireDialogRoot>
    <ConfirmDialog v-if="replacing?.entry" :title="text.replaceTitle" :message="text.replaceHint(replacing.entry.name)" :action="text.replace"
      :cancel="text.cancel" @confirm="replace" @close="replacing = undefined" />
    <ConfirmDialog v-if="removing" :title="text.removeTitle" :message="text.removeHint" :action="text.remove"
      :cancel="text.cancel" @confirm="remove" @close="removing = false" />
  </QuireLocaleProvider>
</template>
