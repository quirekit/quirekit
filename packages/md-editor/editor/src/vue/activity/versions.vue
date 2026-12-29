<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue";
import { createEditorVersionPages } from "@quirekit/editor-ui/activity";
import { QuireButton, QuireInput } from "@quirekit/ui/vue";
import type { VersionRecord } from "@quirekit/edit-history";
import Preview from "./preview.vue";
import { mdVersionView } from "../../activity/presentation";
import type { MdVersionListProps } from "./version-types";
import "./styles.css";
const props = defineProps<MdVersionListProps>();
const view = computed(() => mdVersionView(props.locale)), text = computed(() => view.value.text);
const pages = computed(() => createEditorVersionPages(props.versions, props.documentId));
const state = shallowRef(pages.value.getSnapshot()), name = ref("");
const selected = shallowRef<VersionRecord>(), root = ref<HTMLElement>();
watch(pages, (session, _, cleanup) => {
  selected.value = undefined;
  name.value = "";
  const stop = session.subscribe(() => { state.value = session.getSnapshot(); });
  cleanup(() => { stop(); session.disconnect(); });
  void session.load(true);
}, { immediate:true });
/** Saves the current source, named when a name was typed. */
async function save(): Promise<void> {
  const controller = props.controller();
  if (controller && await pages.value.save(() => controller.save(name.value))) name.value = "";
}
</script>
<template>
  <div ref="root" class="md-versions qk-layout-section" data-md-versions>
    <form v-if="props.controller()" class="md-versions__save qk-layout-row" @submit.prevent="save">
      <QuireInput v-model="name" :disabled="state.saving" :placeholder="text.name" :aria-label="text.name" size="sm" width="100%" />
      <QuireButton type="submit" size="sm" :busy="state.saving">{{ text.save }}</QuireButton>
    </form>
    <p v-if="state.saveFailed" class="md-versions__note qk-layout-caption" role="alert">{{ text.saveFailed }}</p>
    <p v-if="state.failed" class="md-versions__note qk-layout-caption" role="alert">{{ text.failed }} <QuireButton size="xs" variant="ghost" @click="pages.load(!state.cursor)">{{ text.retry }}</QuireButton></p>
    <p v-else-if="!state.loading && !state.items.length" class="md-versions__note qk-layout-caption">{{ text.empty }}</p>
    <ol class="md-versions__list qk-layout-field-tight">
      <li v-for="record in state.items" :key="record.id">
        <QuireButton layout="content" type="button" class="md-versions__item" :data-trigger="record.trigger" @click="selected = record">
          <span class="md-versions__title">{{ view.title(record) }}</span>
          <span class="md-versions__meta qk-layout-caption"><time :datetime="record.createdAt">{{ view.date(record) }}</time>{{ view.author(record) }}</span>
        </QuireButton>
      </li>
    </ol>
    <QuireButton v-if="state.cursor" size="sm" variant="ghost" :busy="state.loading" @click="pages.load(false)">{{ text.more }}</QuireButton>
    <Preview v-if="selected && root" v-bind="props" :record="selected" :owner="root" @close="selected = undefined" @restored="selected = undefined; pages.load(true)" />
  </div>
</template>
