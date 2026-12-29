<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, ref } from "vue";
import type { Editor } from "@quirekit/core";
import { QuirePopoverRoot, QuirePopoverAnchor, QuirePopoverContent, QuireScrollArea, QuireCommandList,
  QuireFileIcon, QuireIcon, type QuireKitCommandListHandle } from "@quirekit/ui/vue";
import { useEditorUIOverlayHost } from "@quirekit/editor-ui/vue";
import { createBlockSuggestions } from "../../ui/insert/slash";
import { blockSuggestionList, chooseBlockSuggestion } from "../../ui/insert/suggestions";
import type { BlockSuggestionState } from "../../ui/insert/types";
import { useBlockLocale } from "../localization/use-locale";

const props = defineProps<{
  /** Canonical document session. */ editor: Editor;
  /** Mounted editor input boundary. */ root: HTMLElement;
}>();
const emit = defineEmits<{ feedback: [message: string] }>();
const { locale } = useBlockLocale();
const overlay = useEditorUIOverlayHost();
const current = shallowRef<BlockSuggestionState | null>(null);
const menu = computed(() => current.value && blockSuggestionList(props.editor, current.value, locale.value));
const files = computed(() => !!current.value && "files" in current.value);
const list = ref<QuireKitCommandListHandle>();
let picker: ReturnType<typeof createBlockSuggestions> | undefined;
/** @param key - Item picked by pointer or keyboard. */
function choose(key: string): void {
  const snapshot = current.value;
  picker?.close();
  if (snapshot) chooseBlockSuggestion(props.editor, snapshot, key, message => emit("feedback", message));
}
onMounted(() => {
  picker = createBlockSuggestions(props.editor, props.root, next => { current.value = next; }, event => list.value?.handleKeydown(event) ?? false);
});
onBeforeUnmount(() => picker?.destroy());
</script>
<template>
  <QuirePopoverRoot v-if="current && menu" :open="true" :auto-focus="false" :restore-focus="false" placement="bottom-start" @update:open="!$event && picker?.close()">
    <QuirePopoverAnchor><span aria-hidden="true" class="qk-block-slash-anchor" :style="{ left: current.anchor.x+'px', top: current.anchor.y+'px' }" /></QuirePopoverAnchor>
    <QuirePopoverContent :portal-target="overlay?.host.value ?? 'body'" :width="menu.width"
      :show-arrow="false" padding="none" border="subtle" :aria-label="menu.title">
      <QuireScrollArea :class="{ 'qk-attachment-mentions': files }" :scrollbar-visibility="files ? 'auto' : 'always'" :viewport-class="files ? '' : 'qk-block-insert-viewport'">
        <QuireCommandList v-if="menu.items.length" ref="list" :label="menu.label" :items="menu.items" :focus-owner="current.owner" @select="choose">
          <template #leading="{ index }">
            <QuireFileIcon v-if="menu.items[index]!.file" :name="menu.items[index]!.file!.name" :media-type="menu.items[index]!.file!.mime" :size="20" />
            <QuireIcon v-else :name="menu.items[index]!.icon!" />
          </template>
        </QuireCommandList>
        <p v-else role="status" class="qk-type-helper qk-block-insert-message">{{ menu.empty }}</p>
      </QuireScrollArea>
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
