<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { projectStoragePlaces, projectStorageLocations } from "@quirekit/storage/workspace";
import { QuireButton, QuireCollapsible, QuireDialogContent, QuireDialogRoot, QuireEmptyState, QuireField, QuireIcon, QuireIconButton, QuireInput, QuireListbox, QuireLocaleProvider, QuireTag, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";
import StorageBrowser from "../browse/browser.vue";
import LocationOptions from "./locations.vue";
import ConfirmDialog from "../conflict/confirm.vue";
import ConnectionFields from "../connect/form.vue";
import { useStoragePicker } from "./session.js";
import type { StoragePickerProps, StorageSelection } from "@quirekit/storage/workspace";
import "../styles.css";

const props = withDefaults(defineProps<StoragePickerProps>(), { accept: () => [], fileName: "", locale: "en", busy: false, errorText: "", saveNotice: "" });
const emit = defineEmits<{
  /** The user confirmed a file or a place. The dialog stays open until the host unmounts it. */ select: [selection: StorageSelection];
  /** The user cancelled. */ close: [];
}>();
const locale = computed(() => props.locale);
const session = useStoragePicker(props, locale, selection => emit("select", selection), () => emit("close"));
const { current, plugin, listing, form, selected, fileName, replacing, working, failure, ready, isDefault, canToggleDefault } = session;
const removing = ref(false);
const folderName = ref<string>();
const folderRow = ref<HTMLElement>();
const locked = computed(() => working.value || props.busy);
const presented = computed(() => projectStoragePlaces(props.workspace, props.locale, props.locationDetails));
const places = computed(() => presented.value.places);
const records = computed(() => presented.value.records);
const locations = computed(() => projectStorageLocations(props, form.value, props.locale, current.value?.plugin));
const text = computed(() => locations.value.text);
const needsSignIn = computed(() => listing.error.value?.code === "unauthenticated");
// Storages without secret fields grant access in their own prompt or page, so they ask again instead of opening the form.
const entersSecrets = computed(() => plugin.value?.fields.some(field => field.type === "secret") === true);
const note = computed(() => {
  const capabilities = listing.connection.value?.capabilities;
  if (props.mode === "open" || capabilities === undefined) return "";
  return capabilities.readOnly ? text.value.readOnly : [text.value.guarantees[capabilities.conditionalWrite], props.saveNotice].filter(Boolean).join(props.locale.startsWith("zh") ? "" : " ");
});

/** Shows the name field and puts the cursor there; `autofocus` has no effect on fields added later. */
async function nameFolder(): Promise<void> {
  folderName.value = "";
  await nextTick();
  folderRow.value?.querySelector("input")?.focus();
}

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
      <QuireDialogContent as="form" :title="locations.title" size="medium" v-bind="locations.compact ? { width: 500 } : {}"
        :height="locations.compact ? 'auto' : 'var(--storage-picker-height, 480px)'" :busy="locked" class="storage-picker"
        data-qk-not-prose @submit.prevent="ready && !locked && session.submit()">
        <template v-if="locations.titleLogo" #headerLeading>
          <img class="storage-location__title-logo" :src="locations.titleLogo" alt="" />
        </template>
        <div v-if="form && locations.choosing" class="storage-locations">
          <section v-for="group of locations.groups" :key="group.key" :aria-label="group.title" :data-locations="group.key">
            <h3 class="storage-locations__heading">{{ group.title }}</h3>
            <LocationOptions :items="group.items" :unavailable="locations.unavailable" :locked="locked" @choose="session.chooseLocation" />
          </section>
          <QuireCollapsible v-if="locations.extra.length" :title="locations.more" variant="plain" size="md" :disabled="locked"
            class="storage-locations__more">
            <template #trigger><span class="storage-locations__trigger">{{ locations.more }}</span></template>
            <LocationOptions :items="locations.extra" :unavailable="locations.unavailable" :locked="locked" @choose="session.chooseLocation" />
          </QuireCollapsible>
        </div>
        <ConnectionFields v-else-if="form" :fixed-kind="!!preferredLocations" :form="form" :plugins="workspace.plugins" :locale="locale" :secrets-notice="secretsNotice" :connect-notices="connectNotices" :busy="locked" />
        <div v-else-if="records.length > 0" :class="{ 'storage-picker__layout': !locations.saved }">
          <aside :class="locations.saved ? 'storage-saved' : 'storage-picker__sidebar'">
            <QuireListbox max-height="none" :model-value="current ? [current.id] : []" :items="records" :label="text.connections" hide-label
              :density="locations.saved ? 'regular' : 'compact'" :disabled="locked" @select="session.choose">
              <template #item="{ item, selected: chosen }">
                <QuireTooltipRoot placement="bottom-start" :disabled="!places.get(item.value)?.about">
                  <QuireTooltipTrigger as-child>
                    <span class="storage-place">
                      <img v-if="places.get(item.value)?.logo" class="storage-place__logo" :src="places.get(item.value)?.logo" alt="" />
                      <span class="qk-layout-row-tight">
                        <span class="qk-layout-truncate">{{ item.label }}</span>
                        <QuireTag v-if="places.get(item.value)?.isDefault" class="qk-layout-fixed" size="xs" variant="subtle">{{ text.isDefault }}</QuireTag>
                      </span>
                      <span v-if="places.get(item.value)?.kind" class="qk-layout-caption qk-layout-truncate" aria-hidden="true">{{ places.get(item.value)?.kind }}</span>
                    </span>
                  </QuireTooltipTrigger>
                  <QuireTooltipContent :content="places.get(item.value)?.about ?? ''" />
                </QuireTooltipRoot>
                <span class="storage-place__mark" aria-hidden="true">
                  <QuireIcon v-if="locations.saved" name="chevronRight" :size="16" />
                  <QuireIcon v-else-if="chosen" name="check" :size="16" />
                </span>
              </template>
            </QuireListbox>
            <QuireButton v-if="locations.saved" size="xl" variant="soft" :disabled="locked" @click="session.add">
              <template #leading><QuireIcon name="plus" /></template>{{ text.add }}
            </QuireButton>
            <QuireButton v-else class="storage-picker__add" size="sm" variant="text" :disabled="locked" @click="session.add">{{ text.add }}</QuireButton>
          </aside>
          <section v-if="!locations.saved" class="storage-picker__files">
            <QuireEmptyState v-if="current === undefined" class="storage-picker__choose" size="sm" :description="text.choosePlace" />
            <StorageBrowser v-else :selected="selected" :listing="listing" :root="current.label" :accept="accept" :locale="locale"
              @update:selected="session.pick" @navigate="session.show($event, true)" @edit="session.edit" @submit="ready && !locked && session.submit()">
              <template #actions>
                <QuireTooltipRoot v-if="isDefault !== undefined">
                  <QuireTooltipTrigger as-child>
                    <span class="qk-layout-fixed">
                      <QuireButton size="sm" variant="text" :disabled="locked || !canToggleDefault" @click="session.toggleDefault">{{ isDefault ? text.clearDefault : text.setDefault }}</QuireButton>
                    </span>
                  </QuireTooltipTrigger>
                  <QuireTooltipContent :content="text.defaultHint" :subject-disabled="!canToggleDefault" :disabled-reason="text.defaultNeedsAccess" />
                </QuireTooltipRoot>
                <QuireTooltipRoot v-if="listing.connection.value?.capabilities.readOnly === false">
                  <QuireTooltipTrigger as-child>
                    <QuireIconButton size="sm" :label="text.newFolder" :disabled="locked || folderName !== undefined" @click="nameFolder"><QuireIcon name="folderPlus" /></QuireIconButton>
                  </QuireTooltipTrigger>
                  <QuireTooltipContent :content="text.newFolder" />
                </QuireTooltipRoot>
              </template>
              <template v-if="folderName !== undefined" #top>
                <div ref="folderRow" class="qk-layout-row">
                  <QuireInput v-model="folderName" class="qk-layout-grow" :aria-label="text.newFolder" :placeholder="text.newFolder" autocomplete="off"
                    @keydown.enter.prevent="createFolder" @keydown.esc.stop.prevent="folderName = undefined" />
                  <QuireButton variant="soft" :disabled="locked || !folderName.trim()" @click="createFolder">{{ text.create }}</QuireButton>
                  <QuireButton variant="text" @click="folderName = undefined">{{ text.cancel }}</QuireButton>
                </div>
              </template>
              <template #error>
                <QuireEmptyState class="storage-browser__state" :title="text.failed" :description="text.errors[listing.error.value?.code ?? 'unexpected']">
                  <template #actions>
                    <QuireButton v-if="needsSignIn && entersSecrets" variant="soft" @click="session.edit">{{ text.signIn }}</QuireButton>
                    <QuireButton v-else variant="soft" @click="session.show(listing.path.value, true)">{{ needsSignIn ? text.authorize : text.retry }}</QuireButton>
                  </template>
                </QuireEmptyState>
              </template>
            </StorageBrowser>
            <p v-if="locations.notice" class="qk-layout-note storage-text">{{ locations.notice }}</p>
            <QuireField v-if="mode === 'save'" :label="text.fileName" :description="note">
              <template #default="{ controlProps }">
                <QuireInput v-bind="controlProps" v-model="fileName" autocomplete="off" spellcheck="false" />
              </template>
            </QuireField>
          </section>
        </div>
        <template v-if="locations.footer || failure || errorText" #footer>
          <p v-if="failure || errorText" class="storage-picker__error" role="alert">{{ failure || errorText }}</p>
          <template v-if="form">
            <QuireButton v-if="form.record" class="storage-picker__remove" color="danger" variant="text" :disabled="locked" @click="removing = true">{{ text.remove }}</QuireButton>
            <QuireButton variant="soft" @click="session.back">{{ locations.back ? text.back : text.cancel }}</QuireButton>
            <QuireButton v-if="!locations.choosing" type="submit" color="primary" variant="solid" :busy="working" :disabled="!ready">{{ locations.submit }}</QuireButton>
          </template>
          <template v-else>
            <QuireButton variant="soft" @click="emit('close')">{{ text.cancel }}</QuireButton>
            <QuireButton type="submit" color="primary" variant="solid" :busy="locked" :disabled="!ready">{{ mode === 'open' ? text.openAction : text.saveAction }}</QuireButton>
          </template>
        </template>
      </QuireDialogContent>
    </QuireDialogRoot>
    <ConfirmDialog v-if="replacing?.entry" :title="text.replaceTitle" :message="locations.replaceHint(replacing)" :action="text.replace"
      :cancel="text.cancel" @confirm="replace" @close="replacing = undefined" />
    <ConfirmDialog v-if="removing" :title="text.removeTitle" :message="text.removeHint" :action="text.remove"
      :cancel="text.cancel" @confirm="remove" @close="removing = false" />
  </QuireLocaleProvider>
</template>
