<script setup lang="ts">
import { QuireMenu, QuireIconButton, QuireIcon } from "@quirekit/ui/vue";
import type { BlockEditorInstance } from "../../runtime";
import { useBlockLocale } from "./use-locale";
import { blockLanguageMenu } from "../../ui/workspace";

const { t, locale } = useBlockLocale();
defineProps<{ /** Stable product instance; language changes retain its document. */ instance: BlockEditorInstance }>();
</script>
<template>
  <QuireMenu :items="blockLanguageMenu(locale)" :aria-label="t('界面语言')"
    @select="value => instance.setLocale(value === 'en' ? 'en' : 'zh-CN')">
    <template #trigger><QuireIconButton :label="t('界面语言')" variant="ghost"><QuireIcon name="languages" /></QuireIconButton></template>
  </QuireMenu>
</template>
