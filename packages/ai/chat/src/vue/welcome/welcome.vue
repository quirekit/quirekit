<script setup lang="ts">
import { QuireButton, QuireIcon, QuireTypography } from "@quirekit/ui/vue";

defineProps<{
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Seed an editable draft, without submitting it. */
  draft: [text: string];
}>();
const suggestions = [
  {
    id: "summarize",
    "zh-CN": { title: "梳理文档要点", prompt: "请阅读当前文档，梳理主要内容并提炼关键要点。" },
    en: { title: "Find the key points", prompt: "Read the current document and summarize its key points." }
  },
  {
    id: "refine",
    "zh-CN": { title: "润色文字表达", prompt: "请润色当前文档的表达，保留原意，让文字更清晰、流畅。" },
    en: { title: "Refine the writing", prompt: "Refine the wording of the current document for clarity and flow, preserving its meaning." }
  },
  {
    id: "draft",
    "zh-CN": { title: "起草新的内容", prompt: "请帮我起草一段内容，主题是：" },
    en: { title: "Draft something new", prompt: "Help me draft a passage about: " }
  }
] as const;
</script>

<template>
  <div class="qk-ai-welcome">
    <QuireTypography as="h2" class="qk-ai-welcome__title" variant="sectionTitle">{{ locale === 'zh-CN' ? '想从哪里开始？' : 'Where would you like to start?' }}</QuireTypography>
    <QuireTypography variant="body" class="qk-ai-welcome__intro">{{ locale === 'zh-CN' ? '选一条建议作为草稿，或直接提问。' : 'Pick a prompt to edit, or ask a question.' }}</QuireTypography>
    <div class="qk-ai-welcome__prompts" role="group" :aria-label="locale === 'zh-CN' ? '试试这些文档任务' : 'Try a document task'">
      <QuireButton v-for="suggestion in suggestions" :key="suggestion.id" class="qk-ai-welcome__prompt"
        variant="ghost" size="md" block @click="emit('draft', suggestion[locale].prompt)">
        <template #leading><QuireIcon class="qk-ai-welcome__cue" name="cornerDownRight" /></template>
        {{ suggestion[locale].title }}
      </QuireButton>
    </div>
  </div>
</template>
