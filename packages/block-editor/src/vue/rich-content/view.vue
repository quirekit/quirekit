<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref } from "vue";
import type { Node as PMNode } from "@quirekit/pm";
import { QuireButton, QuireMediaPlayer } from "@quirekit/ui/vue";
import type { BlockResource, RichContentSurface } from "../../rich-content/types";
import { blockResourceActions } from "../../ui/objects/actions";
import MediaPreview from "../media/gallery/preview.vue";
import { collectBlockMediaGallery } from "../../ui/media/gallery/items";
import type { BlockMediaGallery } from "../../ui/media/gallery/types";
import ObjectToolbar from "../objects/toolbar.vue";

const { t, locale } = useBlockLocale();
const props=defineProps<{/** Stable mount. */ surface:RichContentSurface;/** Accepted node. */ node:PMNode;/** Live permission. */ editable:boolean}>();
const attrs=computed(()=>props.node.attrs),gallery=computed(()=>props.node.type.name==="imageGallery");
const resources=computed(()=>attrs.value.items as BlockResource[]??[]),preview=ref<BlockMediaGallery|null>(null);
const actions = computed(() => blockResourceActions(props.surface, props.node, props.editable, locale.value));
/** @param index - Image ordinal inside this gallery. */
function viewImage(index:number):void {
  const position=props.surface.position();if(position!==undefined)preview.value=collectBlockMediaGallery(props.surface.editor,position,index);
}
</script>
<template>
  <div class="qk-rich-object">
    <ObjectToolbar :surface="surface" :label="actions.label" :items="actions.tools" @execute="actions.execute($event.value)" />
    <div class="qk-rich-object__body">
    <template v-if="gallery">
      <div class="qk-rich-image-grid" :style="{'--qk-gallery-columns':attrs.columns}">
        <QuireButton v-for="(item,index) in resources" :key="item.id" layout="content" class="qk-rich-image" :aria-label="t('查看图片：{name}', { name: item.name })" @click="viewImage(index)">
          <img :src="item.src" :alt="item.alt||item.name" loading="lazy" @error="($event.target as HTMLImageElement).dataset.failed='true'" />
        </QuireButton>
      </div>
    </template>
    <template v-else-if="attrs.kind==='audio'||attrs.kind==='video'">
      <QuireMediaPlayer v-if="resources[0]" data-rich-interactive :kind="attrs.kind" :src="resources[0].src" :title="resources[0].name" />
    </template>
    </div>
    <p v-if="attrs.caption" class="qk-rich-caption">{{attrs.caption}}</p>
  </div>
  <MediaPreview v-if="preview" :editor="surface.editor" :gallery="preview" @close="preview=null" />
</template>
