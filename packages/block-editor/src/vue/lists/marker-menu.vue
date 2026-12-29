<script setup lang="ts">
import { shallowRef, watch } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui/vue";
import { QuireMenu } from "@quirekit/ui/vue";
import { useBlockLocale } from "../localization/use-locale";
import { bindBlockListMarker } from "../../lists/target";
import type { BlockListMarkerMenu } from "../../lists/types";

const { t, localize } = useBlockLocale();
const props = defineProps<{
  /** Canonical command owner. */ readonly editor: Editor;
  /** Product-owned content host receiving renderer intents. */ readonly root: HTMLElement;
  /** Current permission; revokes the open target when changed. */ readonly editable: boolean;
}>();
const menu = shallowRef<BlockListMarkerMenu | null>(null);
watch(() => [props.root, props.editor, props.editable], (_, __, release) => {
  if (props.editable) release(bindBlockListMarker(props.editor, props.root, next => { menu.value = next; }));
}, { immediate: true });
</script>

<template>
  <EditorUIAnchoredOverlay v-if="menu" :show="true" :anchor="menu.anchor()" :resolve-anchor="menu.anchor" placement="bottom-start">
    <QuireMenu :open="true" :portalled="false" :positioned="false" :items="localize(menu.items)" :aria-label="t('列表操作')" width="208px"
      @select="menu.execute" @update:open="!$event && menu?.close()" />
  </EditorUIAnchoredOverlay>
</template>
