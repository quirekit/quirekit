<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, shallowRef, onMounted, onBeforeUnmount } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorUIAnchoredOverlay, EditorUIObjectFrame, EditorUIObjectToolbar, useEditorUIOverlayHost } from "@quirekit/editor-ui/vue";
import { bindBlockMediaContext } from "../../ui/media/context";
import { blockMediaTools, executeBlockMedia } from "../../ui/media/actions";
import { readMediaPresentation } from "../../media/presentation";
import { updateBlockMedia } from "../../media/commands";
import type { BlockMediaContext, BlockMediaTask } from "../../ui/media/types";
import MediaDialog from "./dialog.vue";
import { registerMediaMenu } from "../../ui/media/menu";
import { collectBlockMediaGallery } from "../../ui/media/gallery/items";
import type { BlockMediaGallery } from "../../ui/media/gallery/types";
import MediaPreview from "./gallery/preview.vue";
import { registerBlockMediaPreview } from "../../media/preview";
import { bindBlockMediaOwnership } from "../../ui/objects/ownership";

const { t, localize } = useBlockLocale();
const props = defineProps<{ /** Document session. */ editor: Editor; /** Current editing policy. */ editable: boolean; /** Clipping owner. */ viewport: HTMLElement }>();
const context = shallowRef<BlockMediaContext | null>(null);
let releaseContext: (() => void) | undefined;
onMounted(() => { releaseContext = bindBlockMediaContext(props.editor, props.viewport, next => context.value = next); });
onBeforeUnmount(() => releaseContext?.());
const target = computed(() => context.value?.target);
const frame = computed(() => context.value?.frame);
const overlay = useEditorUIOverlayHost();
const media = computed(() => readMediaPresentation(target.value?.node.attrs.media));
const items = computed(() => context.value ? blockMediaTools(props.editor,context.value) : []);
const gallery = shallowRef<BlockMediaGallery | null>(null);
const covered = shallowRef(false);
let releaseOwner: (() => void) | undefined;
onMounted(() => { releaseOwner = bindBlockMediaOwnership(props.editor, props.viewport, () => target.value?.pos, next => { covered.value = next; }); });
onBeforeUnmount(() => releaseOwner?.());
const releasePreview = registerBlockMediaPreview(props.editor, position => { gallery.value = collectBlockMediaGallery(props.editor, position); });
onBeforeUnmount(releasePreview);
const dialog = shallowRef<BlockMediaTask | null>(null);
const anchor = computed(() => { const rect = frame.value?.rect; return rect ? { x: rect.x, y: rect.y, rects: [rect] } : null; });
const releaseMenu = registerMediaMenu(props.editor, execute);
onBeforeUnmount(releaseMenu);
/** @param value - Shared object-toolbar intent; every write validates the current atom. */
function execute(value: string): void {
 dialog.value = executeBlockMedia(props.editor,context.value,value);
}
</script>
<template>
 <template v-if="target && frame && context">
  <EditorUIObjectFrame v-if="editable" :frame="frame" :portal-target="overlay?.host.value" :identity="target" :viewport="viewport" :maximum-width="context.maximumWidth" :lock-aspect-ratio="media.lockAspectRatio"
   @resize="updateBlockMedia(editor, target, { width: $event.rect.width, height: $event.rect.height })" />
  <EditorUIAnchoredOverlay :show="!covered && !gallery" :anchor="anchor" placement="top" layer="chrome">
  <div data-block-media-tools :data-compact="context.compact || undefined">
   <EditorUIObjectToolbar overflow="collapse" :mode="context.compact ? 'mobile' : 'desktop'"
     :popup-presentation="context.compact ? 'bottom' : 'anchored'" :label="t('图片快捷工具')" :items="localize(items)" @execute="execute($event.value)" />
  </div>
  </EditorUIAnchoredOverlay>
 </template>
 <MediaPreview v-if="gallery" :editor="editor" :gallery="gallery" @close="gallery = null" />
 <MediaDialog v-if="dialog" :key="dialog.task" :editor="editor" :source="dialog" @close="dialog = null" />
</template>
