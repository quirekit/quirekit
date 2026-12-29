<script setup lang="ts">
import { shallowRef, watch } from "vue";
import type { EditorState } from "@quirekit/cm-state";
import type { MsfeEditor, MsfeTarget } from "@quirekit/msfe-core";
import type { MdMentionSource } from "../../commands/types";
import type { MdDialogKind } from "../dialogs/types";
import type { MdFileMode } from "../files/types";
import { useMdDocumentLayer } from "../overlays/context";
import type { MdEditorLocale, MdSelectionAction } from "../types";
import type { MdFloatingAnchor, MdFloatingSize } from "../../workspace/selection/types";
import { floatingAttributes, observeFloatingSize } from "../../workspace/selection/placement";
import { bindFloatingSelection } from "../../workspace/selection/floating";
import Toolbar from "./toolbar.vue";
import "./floating.css";
const props = defineProps<{
  /** Canonical source and native layout owner. */ editor: MsfeEditor;
  /** Accepted selection; geometry is read only after it changes. */ state: EditorState;
  /** Desktop presentation without another product task. */ enabled: boolean;
  /** Whether comments can be added; a readonly source then still offers the comment action. */ commentable?: boolean;
  /** Control language. */ locale: MdEditorLocale;
  /** Host contacts, forwarded to the shared toolbar context. */ mentions?: MdMentionSource | undefined;
  /** Host commands appended after the formatting actions. */ selectionActions?: readonly MdSelectionAction[] | undefined;
  /** @returns Height of sticky chrome above the document; the toolbar flips below a selection it would cover. */ stickyTop: () => number;
}>();
const emit = defineEmits<{
  /** Open a source-anchored product editor, such as the link dialog. */ edit: [kind: MdDialogKind, target?: MsfeTarget, body?: string];
  /** Unused by the selection preset; forwarded for contract parity. */ file: [mode: MdFileMode, exporter?: string];
  /** Open a comment draft for the selection. */ comment: [];
}>();
const layer = useMdDocumentLayer();
const position = shallowRef<MdFloatingAnchor | null>(null);
const expanded = shallowRef(false);
const surface = shallowRef<HTMLElement | null>(null);
const size = shallowRef<MdFloatingSize | null>(null);
watch(surface, (element, _old, cleanup) => {
  if (!element) { size.value = null; return; }
  cleanup(observeFloatingSize(element, next => { size.value = next; }));
}, { flush: "post" });

watch(() => props.editor, (editor, _old, cleanup) => {
  const owner = bindFloatingSelection(editor, {
    layer: () => layer.value, surface: () => surface.value,
    enabled: () => props.enabled, expanded: () => expanded.value,
    commentable: () => !!props.commentable, stickyTop: () => props.stickyTop(),
    publish: next => { position.value = next; },
  });
  const stop = watch([() => props.enabled, expanded, () => props.commentable], ([enabled]) => {
    if (!enabled) expanded.value = false;
    owner.synchronize();
  }, { flush: "sync" });
  cleanup(() => { stop(); owner.dispose(); });
}, { immediate: true });
</script>
<template>
  <div v-if="position" ref="surface" class="md-floating-toolbar" data-md-floating-toolbar v-bind="floatingAttributes(position, size)">
    <!-- Rendered inside the document layer: absolute, in layer pixels, moved by the browser while scrolling. -->
    <Toolbar preset="selection" :active="!!position" :editor="editor" :state="state" :locale="locale" :mentions="mentions" :selection-actions="selectionActions"
      @edit="(...args) => emit('edit', ...args)" @comment="emit('comment')" @file="(...args) => emit('file', ...args)" @expanded="expanded = $event" />
  </div>
</template>
