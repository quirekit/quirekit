<script setup lang="ts">
import { QuireIcon, QuireIconButton } from "@quirekit/ui/vue";

defineProps<{
  /** Bounded excerpt of the selected content at the relevant point in time. */
  readonly excerpt: string;
  /** Language of the quote label and removal action. */
  readonly locale: "zh-CN" | "en";
  /** Only the live composer quote can be removed. */
  readonly removable?: boolean;
}>();
defineEmits<{ /** Remove the automatic quote from this draft. */ remove: [] }>();
</script>

<template>
  <div class="qk-ai-selection-quote" :data-removable="removable || undefined" role="group"
    :aria-label="locale === 'zh-CN' ? '选区引用' : 'Selection quote'">
    <QuireIcon class="qk-ai-selection-quote__icon" name="textQuote" :size="16" />
    <span class="qk-ai-selection-quote__label">{{ locale === 'zh-CN' ? '选区' : 'Selection' }}</span>
    <span class="qk-ai-selection-quote__excerpt" :title="excerpt" dir="auto">{{ excerpt || (locale === 'zh-CN' ? '所选文档内容' : 'Selected document content') }}</span>
    <QuireIconButton v-if="removable" size="xs" variant="ghost" :label="locale === 'zh-CN' ? '移除选区引用' : 'Remove selection quote'"
      :title="locale === 'zh-CN' ? '移除选区引用' : 'Remove selection quote'" @click="$emit('remove')">
      <QuireIcon name="close" :size="12" />
    </QuireIconButton>
  </div>
</template>
