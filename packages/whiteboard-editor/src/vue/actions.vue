<script setup lang="ts">
import { quireIconRegistry } from "@quirekit/ui";
import { QuireIconProvider, QuireLocaleProvider, QuireThemeProvider, QuireToolbar } from "@quirekit/ui/vue";
import type { WhiteboardActionsProjection } from "../ui/types";

defineProps<{ /** Current guarded source actions and product presentation. */ model: WhiteboardActionsProjection }>();
</script>
<template>
  <QuireLocaleProvider :locale="model.locale"><QuireThemeProvider :theme="model.theme"><QuireIconProvider :registry="quireIconRegistry">
    <QuireToolbar :label="model.label" :items="model.items" variant="plain" preserve-focus @execute="model.execute($event.value)" />
  </QuireIconProvider></QuireThemeProvider></QuireLocaleProvider>
</template>
