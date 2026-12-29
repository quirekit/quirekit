<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, onBeforeUnmount, ref, shallowRef } from "vue";
import { QuireCodeBlockHeader, QuireSelect, QuireThemeProvider, QuireOverlayProvider, QuireToolbar } from "@quirekit/ui/vue";
import type { BlockCodeEntry } from "../../code/types";
import { blockCodeHeader } from "../../code/header";
import { useBlockCodeTheme } from "./theme";
const { t, locale } = useBlockLocale();
const props = defineProps<{ /** Retained code node. */ entry: BlockCodeEntry; /** Narrow workspace. */ compact: boolean }>();
const { surface, subscribe } = props.entry;
const state = shallowRef(surface.snapshot());
onBeforeUnmount(subscribe(() => { state.value = surface.snapshot(); }));
const error = ref("");
const theme = useBlockCodeTheme(surface, () => state.value.theme);
const model = computed(() => blockCodeHeader(surface, state.value, locale.value));
/** @param value - Explicit grammar selection. */
function select(value: string | undefined): void {
  if (value !== undefined) error.value = model.value.select(value);
}
/** @param value - Public settings action. */
function configure(value: string): void { error.value = model.value.configure(value); }
</script>
<template>
  <QuireThemeProvider :theme="theme" :surface="false">
  <QuireOverlayProvider strategy="fixed">
  <QuireCodeBlockHeader :get-code="surface.getCode">
    <template #title>
      <QuireSelect :label="t('代码语言')" :model-value="model.language" :items="model.languages" :disabled="state.readOnly" variant="text" size="xs" width="132px" content-width="180px" @value-change="select" />
      <span v-if="error" role="status" class="qk-type-helper">{{ t(error) }}</span>
    </template>
    <template #actions>
      <QuireToolbar :label="t('代码显示')" variant="plain" overflow="visible" preserve-focus
        :popup-presentation="compact ? 'bottom' : 'anchored'" :items="model.controls" @execute="configure($event.value)" />
    </template>
  </QuireCodeBlockHeader>
  </QuireOverlayProvider>
  </QuireThemeProvider>
</template>
