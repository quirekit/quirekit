<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from "vue";
import { mdPanelActions } from "../../panels/session";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { MdEditorPanel, MdEditorPanelLayout, MdEditorPanelMount } from "../../panels/types";
import type { MdEditorLocale } from "../types";
const props = defineProps<{
  /** Panel to show. */ panel: MdEditorPanel;
  /** Mounted editor. */ editor: MsfeEditor;
  /** Control language. */ locale: MdEditorLocale;
  /** Whether the panel is shown; content stays mounted while hidden. */ open: boolean;
  /** Layout the panel is shown in. */ layout: MdEditorPanelLayout;
}>();
const emit = defineEmits<{
  /** The panel asked to close. */ close: [];
  /** The panel asked for another layout. */ layout: [layout: MdEditorPanelLayout];
}>();
const frame = shallowRef<HTMLElement | null>(null);
let mounted: MdEditorPanelMount | undefined;
let disposed = false;
// Content mounts on first open and then lives with the editor, so a conversation keeps its place.
watch([() => props.open, frame], ([open, element]) => {
  if (!open || !element || mounted) return;
  mounted = props.panel.mount({
    editor: props.editor, locale: props.locale, layout: props.layout, ownerDocument: element.ownerDocument,
    ...mdPanelActions(props.editor, props.panel, () => props.open && !disposed, () => emit("close"), layout => emit("layout", layout)),
  });
  element.append(mounted.element);
}, { immediate: true, flush: "post" });
watch(() => [props.locale, props.layout] as const, ([locale, layout]) => mounted?.update({ locale, layout }));
onBeforeUnmount(() => { disposed = true; mounted?.destroy(); mounted = undefined; });
</script>
<template>
  <section v-show="open" ref="frame" class="md-editor__panel" :aria-label="panel.label[locale]" :data-panel="panel.id" />
</template>
