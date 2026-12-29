<script setup lang="ts">
import { computed, shallowRef, watch } from "vue";
import { QuireButton, QuireImage, QuireImagePreview } from "@quirekit/ui/vue";
import type { QuireDocumentObjectChange } from "@quirekit/ai-runtime";
import type { AiChatImage } from "../types";
import { bindChatReviewImages, chatReviewImages } from "../transcript/review/images";

const props = defineProps<{
  /** Objects of one change whose image changed, was added or was removed. */
  readonly objects: readonly QuireDocumentObjectChange[];
  /** Product language. */
  readonly locale: "zh-CN" | "en";
  /** Host resolver lending displayable images. */
  readonly resolveImage: (source: unknown) => Promise<AiChatImage | null>;
}>();
const images = shallowRef<ReadonlyMap<string, AiChatImage>>(new Map());
watch([() => props.objects, () => props.resolveImage], ([objects, resolve], _, cleanup) => {
  images.value = new Map();
  cleanup(bindChatReviewImages(objects, resolve, value => { images.value = value; }));
}, { immediate:true });
const gallery = computed(() => chatReviewImages(props.objects, images.value, props.locale));
</script>

<template>
  <QuireImagePreview :items="gallery.items">
    <template #default="{ open }">
      <div class="qk-ai-review__objects">
        <div v-for="(row, index) in gallery.rows" :key="index" class="qk-ai-review__object" :data-kind="row.kind">
          <span v-if="row.label" class="qk-ai-review__where">{{ row.label }}</span>
          <div class="qk-ai-review__images">
            <template v-for="item in row.sides" :key="item.side">
              <span v-if="item.arrow" class="qk-ai-review__arrow" aria-hidden="true">→</span>
              <figure class="qk-ai-review__figure" :data-side="item.side">
                <QuireButton v-if="item.src !== undefined" variant="text" block class="qk-ai-review__thumb"
                  :aria-label="item.view" @click="open(item.position)">
                  <QuireImage :src="item.src" :alt="item.title" width="100%" :height="120" fit="contain" loading="eager" />
                </QuireButton>
                <div v-else class="qk-ai-review__placeholder" />
                <figcaption class="qk-ai-review__caption">{{ item.caption }}</figcaption>
              </figure>
            </template>
          </div>
        </div>
      </div>
    </template>
  </QuireImagePreview>
</template>
