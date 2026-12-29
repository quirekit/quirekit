<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed } from "vue";
import type { Node as PMNode } from "@quirekit/pm";
import { QuireAttachments, QuireFileIcon } from "@quirekit/ui/vue";
import { blockAttachmentPresentation } from "../../attachments/presentation";
import type { RichContentSurface } from "../../rich-content/types";
import ObjectToolbar from "../objects/toolbar.vue";

const { t } = useBlockLocale();
const props = defineProps<{
  /** Retained file owner. */ surface: RichContentSurface;
  /** Current canonical node. */ node: PMNode;
  /** Live permission. */ editable: boolean;
}>();
const presentation = computed(() => blockAttachmentPresentation(props.surface, props.node, props.editable));
</script>
<template>
  <span class="qk-rich-object qk-attachment-object" :data-attachment-view="presentation.mode">
    <ObjectToolbar :surface="surface" :label="t('附件快捷工具')" :items="presentation.tools" @execute="presentation.execute($event.value)" />
    <span class="qk-rich-object__body qk-attachment-object__body" @click="presentation.click">
      <span v-if="node.isInline" class="qk-attachment-references" role="group" :aria-label="t('文档附件')">
        <component :is="editable ? 'span' : 'a'" v-for="item in presentation.fileItems" :key="item.id"
          class="qk-attachment-reference" :data-attachment-id="item.id" :title="item.name"
          :href="editable ? undefined : item.url" :download="editable ? undefined : item.name"
          :target="editable ? undefined : '_blank'" :rel="editable ? undefined : 'noopener noreferrer'">
          <QuireFileIcon class="qk-attachment-reference__icon" :name="item.name" :media-type="item.mediaType" :size="12" />
          <span class="qk-attachment-reference__name" dir="auto">{{ item.name }}</span>
        </component>
      </span>
      <QuireAttachments v-else :items="presentation.fileItems" :label="t('文档附件')" layout="list" :preview="false" @action="presentation.action" />
    </span>
    <span v-if="!node.isInline&&node.attrs.caption" class="qk-rich-caption">{{node.attrs.caption}}</span>
  </span>
</template>
