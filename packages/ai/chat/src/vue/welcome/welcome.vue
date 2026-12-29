<script setup lang="ts">
import { computed } from "vue";
import { chatWelcome } from "../../start/defaults";
import { QuireButton, QuireIcon, QuireTypography } from "@quirekit/ui/vue";

const props = defineProps<{
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Seed an editable draft, without submitting it. */
  draft: [text: string];
}>();
const page = computed(() => chatWelcome(props.locale));
</script>

<template>
  <div class="qk-ai-welcome">
    <QuireTypography as="h2" class="qk-ai-welcome__title" variant="sectionTitle">{{ page.title }}</QuireTypography>
    <QuireTypography variant="body" class="qk-ai-welcome__intro">{{ page.intro }}</QuireTypography>
    <div class="qk-ai-welcome__prompts" role="group" :aria-label="page.label">
      <QuireButton v-for="suggestion in page.tasks" :key="suggestion.id" class="qk-ai-welcome__prompt"
        variant="ghost" size="md" block @click="emit('draft', suggestion.prompt)">
        <template #leading><QuireIcon class="qk-ai-welcome__cue" name="cornerDownRight" /></template>
        {{ suggestion.label }}
      </QuireButton>
    </div>
  </div>
</template>
