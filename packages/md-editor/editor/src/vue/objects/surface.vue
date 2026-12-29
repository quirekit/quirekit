<script setup lang="ts">
import { inject, shallowRef, watch } from "vue";
import type { EditorState } from "@quirekit/cm-state";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { QuireImagePreview, QuireToolbar } from "@quirekit/ui/vue";
import { useMdDocumentLayer, useMdOverlayTarget } from "../overlays/context";
import { mdImageEditKey, mdPreviewEditKey } from "../context";
import { vueMdGraphics } from "../extensions";
import type { MdEditorLocale } from "../types";
import { bindMdObjectSurface } from "../../objects/controller";
import type { MdObjectSurface } from "../../objects/types";
import "./surface.css";
const props = defineProps<{
  /** Canonical source owner. */ editor: MsfeEditor;
  /** Accepted state, for permission changes. */ state: EditorState;
  /** Control language. */ locale: MdEditorLocale;
  /** Whether no other product task owns the surface. */ enabled: boolean;
  /** @returns Height of sticky chrome above the document, where the action bar docks. */ stickyTop: () => number;
}>();
const portal = useMdOverlayTarget(), layer = useMdDocumentLayer(), editImage = inject(mdImageEditKey, undefined), editPreview = inject(mdPreviewEditKey, undefined);
const surface = shallowRef<MdObjectSurface | null>(null);
watch([() => props.editor, () => props.enabled], ([editor, enabled], _previous, cleanup) => {
  surface.value = null;
  if (!enabled) return;
  const binding = bindMdObjectSurface({
    editor, host: vueMdGraphics, overlay: () => portal.value, layer: () => layer.value, locale: () => props.locale,
    ...(editImage && { editImage }), ...(editPreview && { editPreview }), publish: next => surface.value = next,
  });
  const stop = watch([() => props.locale, () => props.state.readOnly], binding.refresh);
  cleanup(() => { stop(); binding.destroy(); });
}, { immediate: true });
</script>
<template>
  <template v-if="surface">
    <div v-if="surface.ring" class="md-object-selection" data-md-object-selection :style="surface.ring" />
    <div v-if="surface.dock" class="md-object-dock" :style="surface.dock">
      <div class="md-object-actions" data-md-object-actions :style="{ top: `${stickyTop() + 8}px` }">
        <QuireToolbar :label="surface.label" :items="surface.items" variant="plain" preserve-focus @execute="surface.execute" />
      </div>
    </div>
    <QuireImagePreview v-if="surface.gallery" :index="surface.gallery.index" :open="true" :items="surface.gallery.items"
      :portal-target="portal ?? undefined" :final-focus-el="surface.restoreFocus" @update:index="surface.setIndex" @update:open="surface.closeGallery" />
  </template>
</template>
