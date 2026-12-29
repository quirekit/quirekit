<script setup lang="ts">
import { shallowRef, watch } from "vue";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { QuirePopoverAnchor, QuirePopoverContent, QuirePopoverRoot, QuireTag } from "@quirekit/ui/vue";
import { useMdOverlayTarget } from "../overlays/context";
import { bindMdLinkHover } from "./hover";
import { mdEditorMessages } from "../messages";
import DocumentPreview from "../document-links/preview.vue";
import type { MdDocumentLinks } from "../../commands/types";
import type { MdEditorLocale } from "../types";
import type { MdLinkPreview } from "../links/types";
import "./card.css";

const props = defineProps<{
  /** Mounted source owner whose state holds the installed rules. */ editor:MsfeEditor;
  /** Control language. */ locale:MdEditorLocale;
  /** Host preview loader for document references. */ preview?:MdDocumentLinks["preview"];
}>();
const portal = useMdOverlayTarget(), card = shallowRef<MdLinkPreview | null>(null);
let hover:ReturnType<typeof bindMdLinkHover>;
watch(() => [props.editor,props.preview] as const,([editor,preview],_old,cleanup) => {
  hover = bindMdLinkHover(editor,preview,value => { card.value = value; });
  cleanup(hover.dispose);
},{immediate:true});
</script>
<template>
  <QuirePopoverRoot :open="!!card" placement="bottom-start" :auto-focus="false" :restore-focus="false" @update:open="open => { if (!open) hover.close(); }">
    <QuirePopoverAnchor><span :class="card?.preview ? 'md-document-preview__anchor' : 'md-text-link-card__anchor'" :style="card?.anchor" /></QuirePopoverAnchor>
    <QuirePopoverContent v-if="card" :width="card.preview ? 'min(440px, calc(100vw - 32px))' : 'min(300px, calc(100vw - 32px))'"
      :padding="card.preview ? 'none' : 'default'" :portal-target="portal ?? 'body'" @pointerenter="hover.keepOpen" @pointerleave="hover.scheduleClose">
      <DocumentPreview v-if="card.preview" :preview="card.preview" :url="card.url" :locale="locale" @close="hover.close" />
      <div v-else class="md-text-link-card qk-layout-stack" data-md-text-link-card>
        <span v-if="card.content.subtitle" class="md-text-link-card__subtitle">{{ card.content.subtitle }}</span>
        <p class="md-text-link-card__title qk-layout-break">{{ card.content.title }}</p>
        <p v-if="card.content.description" class="md-text-link-card__description qk-layout-break">{{ card.content.description }}</p>
        <div v-if="card.content.status || card.content.fields?.length" class="md-text-link-card__meta">
          <QuireTag v-if="card.content.status" size="xs" :color="card.content.status.tone ?? 'neutral'">{{ card.content.status.label }}</QuireTag>
          <span v-for="field in card.content.fields ?? []" :key="field.label">{{ field.label }} {{ field.value }}</span>
        </div>
        <a v-if="card.url" class="md-text-link-card__open" :href="card.url" target="_blank" rel="noopener noreferrer" @click="hover.close">{{ mdEditorMessages[locale].openTextLink }}</a>
      </div>
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
