<script setup lang="ts">
import { computed } from "vue";
import type { DrawingGradient, DrawingPatternFill } from "@quirekit/drawing-geometry";
import { QuireCheckbox, QuireField, QuirePresetGallery, QuireSegmented, QuireSelect } from "@quirekit/ui/vue";
import {
  changePaintFillKind, changePaintGradientType, changePaintStart, describePaintFill, paintMessage, paintOpacity, paintTransparency, projectPaintFill,
  type PaintFill, type PaintFillKind, type PaintFillOptions, type PaintGradientType, type PaintLocale, type PaintMessage
} from "../../paint-settings";
import EditorUISettingPopover from "../setting-popover/setting-popover.vue";
import PaintColor from "./color.vue";
import PaintNumber from "./number.vue";
import PaintStops from "./stops.vue";
const props = defineProps<{
  /** Language of the labels. */
  locale: PaintLocale;
  /** Current fill; undefined when several differ. */
  value: PaintFill | undefined;
  /** What may be chosen. */
  options: PaintFillOptions;
  /** Whether editing is blocked. */
  disabled?: boolean;
}>();
const emit = defineEmits<{
  /** New fill. */
  change: [fill: PaintFill];
}>();
const view = computed(() => projectPaintFill(props.locale, props.value, props.options));
/** @param key - Label. @returns Its text. */
const text = (key: PaintMessage) => paintMessage(props.locale, key);
/** @param gradient - New gradient. */
function setGradient(gradient: DrawingGradient): void { emit("change", { kind: "gradient", gradient }); }
/** @param preset - Key of a preset, whose colors replace the current ones. */
function choosePreset(preset: string): void {
  const stops = view.value.gradient?.presets.find(item => item.value === preset)?.result;
  if (stops && props.value?.kind === "gradient") setGradient({ ...props.value.gradient, stops });
}
/** @param change - Changed properties of the pattern. */
function setPattern(change: Partial<DrawingPatternFill>): void {
  if (props.value?.kind === "pattern") emit("change", { kind: "pattern", pattern: { ...props.value.pattern, ...change } });
}
/** @param items - Choices. @param value - One of them. @returns Its picture. */
function picture(items: readonly { readonly value: string; readonly image: string }[], value: string) {
  return { backgroundImage: items.find(item => item.value === value)!.image };
}
</script>
<template>
  <EditorUISettingPopover :label="text('fill')" v-bind="describePaintFill(locale, value)" :disabled="disabled"><div class="qk-paint">
    <QuireSegmented equal size="sm" :label="text('fill')" :items="view.kinds" :model-value="view.kind" :disabled="disabled"
      @update:model-value="emit('change', changePaintFillKind(value, $event as PaintFillKind, options.theme))" />
    <div v-if="value?.kind === 'solid'" class="qk-paint__line">
      <PaintColor :label="text('color')" :value="value.color" :disabled="disabled" @change="emit('change', { ...value, color: $event })" />
      <PaintNumber :label="text('transparency')" :value="paintTransparency(value.opacity)" :min="0" :max="100" :disabled="disabled"
        @change="emit('change', { ...value, opacity: paintOpacity($event) })" />
    </div>
    <template v-if="value?.kind === 'gradient' && view.gradient">
      <QuirePresetGallery :label="text('presets')" hide-label presentation="icons" :items="view.gradient.presets" :model-value="view.gradient.preset" :disabled="disabled"
        :max-columns="options.theme.length" min-item-width="28px" @select="choosePreset">
        <template #preview="{ item }"><span class="qk-paint__swatch" :style="picture(view.gradient!.presets, item.value)" /></template>
      </QuirePresetGallery>
      <PaintStops :locale="locale" :gradient="value.gradient" :disabled="disabled" @change="setGradient({ ...value.gradient, stops: $event })" />
      <div class="qk-paint__line">
        <QuireField v-slot="{ controlProps }" :label="text('type')" width="100%" :disabled="disabled">
          <QuireSelect v-bind="controlProps" :label="text('type')" size="sm" width="100%" :items="view.gradient.types" :model-value="value.gradient.type"
            @update:model-value="setGradient(changePaintGradientType(value.gradient, $event as PaintGradientType))" />
        </QuireField>
        <PaintNumber v-if="value.gradient.type === 'linear'" :label="text('angle')" :value="value.gradient.angle" :min="0" :max="359" :disabled="disabled"
          @change="setGradient({ ...value.gradient, angle: $event })" />
        <QuireField v-if="view.gradient.starts.length" v-slot="{ controlProps }" :label="text('start')" width="100%" :disabled="disabled">
          <QuireSelect v-bind="{ ...controlProps, ...(view.gradient.start === undefined ? {} : { modelValue: view.gradient.start }) }" :label="text('start')" size="sm" width="100%"
            :items="view.gradient.starts" @update:model-value="$event && setGradient(changePaintStart(value.gradient, $event))" />
        </QuireField>
      </div>
      <QuireCheckbox v-if="options.rotates" :label="text('rotate')" :disabled="disabled" :checked="value.gradient.rotateWithShape"
        @update:checked="setGradient({ ...value.gradient, rotateWithShape: $event === true })" />
    </template>
    <template v-if="value?.kind === 'pattern'">
      <QuireSelect :label="text('pattern')" size="sm" width="100%" :items="view.patterns" :model-value="value.pattern.preset" :disabled="disabled"
        @update:model-value="$event && setPattern({ preset: $event as DrawingPatternFill['preset'] })">
        <template #leading><span class="qk-paint__tile" :style="{ backgroundImage: view.patterns.find(item => item.value === (value as { pattern: DrawingPatternFill }).pattern.preset)?.image }" /></template>
        <template #item="{ item }"><span class="qk-paint__choice"><span class="qk-paint__tile" :style="picture(view.patterns, item.value)" />{{ item.label }}</span></template>
      </QuireSelect>
      <div class="qk-paint__line">
        <PaintColor :label="text('foreground')" :value="value.pattern.foreground" :disabled="disabled" @change="setPattern({ foreground: $event })" />
        <PaintColor :label="text('background')" :value="value.pattern.background" :disabled="disabled" @change="setPattern({ background: $event })" />
      </div>
    </template>
  </div></EditorUISettingPopover>
</template>
