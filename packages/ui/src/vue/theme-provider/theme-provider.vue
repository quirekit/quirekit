<script setup lang="ts">
import { computed, inject, provide, type PropType } from "vue";
import { quireKitThemeKey } from "./context";
import QuireThemeSurface from "./surface.vue";
import { resolveThemeScope } from "../../styles/surface";
import type { QuireKitTheme, QuireKitThemeOverrides } from "../../theme/types";

defineOptions({ inheritAttrs: false });

const props = defineProps({
  theme: {
    type: Object as PropType<QuireKitTheme>
  },
  overrides: {
    type: Object as PropType<QuireKitThemeOverrides>
  },
  surface: {
    type: Boolean,
    default: true
  }
});
const parent = inject(quireKitThemeKey, undefined);
provide(quireKitThemeKey, computed(() => resolveThemeScope(parent?.value, props.theme, props.overrides)));
</script>

<template>
  <QuireThemeSurface v-if="props.surface"><slot /></QuireThemeSurface>
  <slot v-else />
</template>
