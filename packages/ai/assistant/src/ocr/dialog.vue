<script setup lang="ts">
import { computed, ref } from "vue";
import { defaultTheme, quireIconRegistry } from "@quirekit/ui";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireField, QuireIconProvider, QuireLocaleProvider, QuireSelect,
  QuireSpace, QuireThemeProvider, QuireTypography } from "@quirekit/ui/vue";
import type { QuireAiOcrPrompt } from "./types";
import { quireAiOcrText } from "./text";

const props = defineProps<{
  /** Authorized destinations and document page scope. */
  prompt: QuireAiOcrPrompt;
  /** Current interface language. */
  locale: string;
}>();
const selected = ref(props.prompt.initial);
const current = computed(() => props.prompt.choices.find(item => item.value === selected.value));
const text = computed(() => quireAiOcrText(props.prompt.scope, props.locale));
</script>

<template>
  <QuireThemeProvider :theme="defaultTheme">
    <QuireLocaleProvider :locale="locale.startsWith('en') ? 'en' : 'zh-CN'">
      <QuireIconProvider :registry="quireIconRegistry">
        <QuireDialogRoot :open="true" @update:open="!$event && prompt.choose(null)">
          <QuireDialogContent :title="text.title" :width="460" height="auto">
            <QuireSpace block orientation="vertical" gap="surfaceCompact">
              <QuireField :label="text.model">
                <QuireSelect v-model="selected" :label="text.model" :items="prompt.choices" width="100%" />
              </QuireField>
              <QuireTypography v-if="current" variant="body">{{ text.notice(current.origin) }}</QuireTypography>
              <QuireTypography variant="helper">{{ text.local }}</QuireTypography>
            </QuireSpace>
            <template #footer>
              <QuireButton variant="text" @click="prompt.choose(null)">{{ text.cancel }}</QuireButton>
              <QuireButton @click="prompt.choose('')">{{ text.useLocal }}</QuireButton>
              <QuireButton variant="solid" color="primary" :disabled="!current" @click="prompt.choose(selected)">{{ text.useAi }}</QuireButton>
            </template>
          </QuireDialogContent>
        </QuireDialogRoot>
      </QuireIconProvider>
    </QuireLocaleProvider>
  </QuireThemeProvider>
</template>
