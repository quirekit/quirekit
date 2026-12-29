<script setup lang="ts">
import { computed, defineAsyncComponent, onScopeDispose, ref, shallowRef } from "vue";
import { QuireClipboard, QuireButton, QuireDiffViewer, QuireSegmented } from "@quirekit/ui/vue";
import type { VersionContent } from "@quirekit/edit-history";
import DialogSurface from "../dialogs/surface.vue";
import { mdVersionPatch, mdVersionView, restoreMdVersion } from "../../activity/presentation";
import { readMdVersion } from "../../activity/read";
import type { MdVersionRefusal } from "../../activity/types";
import type { MdVersionPreviewProps } from "./version-types";
import "./styles.css";
// The panel lives inside the editor, so the read-only preview editor loads lazily to keep module order acyclic.
const MdEditor = defineAsyncComponent(() => import("../editor.vue"));
const props = defineProps<MdVersionPreviewProps>();
const emit = defineEmits<{ /** Dialog dismissed. */ close: []; /** Document now matches the version. */ restored: [] }>();
const view = computed(() => mdVersionView(props.locale)), text = computed(() => view.value.text);
const content = shallowRef<VersionContent>(), refusal = ref<MdVersionRefusal>(), busy = ref(false);
const error = computed(() => refusal.value ? text.value.refused[refusal.value] : undefined);
const tab = ref<string | null>("preview");
const current = props.source();
const patch = computed(() => content.value ? mdVersionPatch(current, content.value.value) : "");
const title = computed(() => view.value.title(props.record));
let live = true;
onScopeDispose(() => { live = false; });
readMdVersion(props.versions, props.documentId, props.record.id).then(found => {
  if (!live) return;
  if (typeof found === "string") refusal.value = found;
  else content.value = found.content;
}, () => { if (live) refusal.value = "missing"; });

/** Restores the version through the editor and closes on success. */
async function restore(): Promise<void> {
  const controller = props.controller();
  if (!controller || !content.value || busy.value) return;
  busy.value = true;
  refusal.value = undefined;
  const failure = await restoreMdVersion(() => controller.restore(props.record.id));
  if (!live) return;
  busy.value = false;
  if (failure) refusal.value = failure;
  else emit("restored");
}
</script>
<template>
  <DialogSurface :owner="owner" :title="title" :error="error" workspace size="large" @close="emit('close')" @escape="emit('close')">
    <div class="md-version-preview qk-layout-section" data-md-version-preview>
      <QuireSegmented v-model="tab" :items="view.tabs" :label="title" size="sm" />
      <p v-if="!content && !error" class="md-version-preview__note qk-layout-caption">{{ text.loading }}</p>
      <div v-else-if="content && tab === 'preview'" class="md-version-preview__document">
        <MdEditor :markdown="content.value" :locale="locale" read-only :toolbar="false" :block-controls="false" :slash-menu="false" :comments="false" layout="embedded" />
      </div>
      <template v-else-if="content">
        <p class="md-version-preview__note qk-layout-caption">{{ patch ? text.compareHint : text.same }}</p>
        <QuireDiffViewer v-if="patch" :patch="patch" :label="text.compare" default-view="diff" :max-height="480" />
      </template>
      <p v-if="content && props.controller()" class="md-version-preview__note qk-layout-caption">{{ text.restoreHint }}</p>
    </div>
    <template #footer>
      <QuireButton variant="ghost" @click="emit('close')">{{ text.close }}</QuireButton>
      <QuireClipboard mode="icon" :value="content?.value ?? ''" :owner-document="owner.ownerDocument">
        <template #control="{ copy, copying, disabled, describedBy, copied }">
          <QuireButton variant="ghost" :disabled="disabled" :aria-disabled="copying || undefined"
            :aria-describedby="describedBy" @click="copy">{{ copied ? text.copied : text.copy }}</QuireButton>
        </template>
      </QuireClipboard>
      <QuireButton v-if="props.controller()" variant="solid" :disabled="!content" :busy="busy" @click="restore">{{ text.restore }}</QuireButton>
    </template>
  </DialogSurface>
</template>
