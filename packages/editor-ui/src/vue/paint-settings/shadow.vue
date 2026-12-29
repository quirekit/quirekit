<script setup lang="ts">
import { QuireSegmented } from "@quirekit/ui/vue";
import {
  defaultPaintShadow, describePaintShadow, paintMessage, paintOpacity, paintShadowKinds, paintTransparency,
  type PaintLocale, type PaintMessage, type PaintShadow
} from "../../paint-settings";
import EditorUISettingPopover from "../setting-popover/setting-popover.vue";
import PaintColor from "./color.vue";
import PaintNumber from "./number.vue";
const props = defineProps<{
  /** Language of the labels. */
  locale: PaintLocale;
  /** Current shadow, null for none; undefined when several differ. */
  value: PaintShadow | null | undefined;
  /** Whether editing is blocked. */
  disabled?: boolean;
}>();
const emit = defineEmits<{
  /** New shadow; null for none. */
  change: [shadow: PaintShadow | null];
}>();
/** @param key - Label. @returns Its text. */
const text = (key: PaintMessage) => paintMessage(props.locale, key);
/** @param change - Changed properties. */
function edit(change: Partial<PaintShadow>): void { if (props.value) emit("change", { ...props.value, ...change }); }
</script>
<template>
  <EditorUISettingPopover :label="text('shadow')" v-bind="describePaintShadow(locale, value)" :disabled="disabled"><div class="qk-paint">
    <QuireSegmented equal size="sm" :label="text('shadow')" :items="paintShadowKinds(locale)" :disabled="disabled"
      :model-value="value === undefined ? '' : value ? 'some' : 'none'" @update:model-value="emit('change', $event === 'none' ? null : defaultPaintShadow)" />
    <template v-if="value">
      <div class="qk-paint__line">
        <PaintColor :label="text('color')" :value="value.color" :disabled="disabled" @change="edit({ color: $event })" />
        <PaintNumber :label="text('transparency')" :value="paintTransparency(value.opacity)" :min="0" :max="100" :disabled="disabled" @change="edit({ opacity: paintOpacity($event) })" />
      </div>
      <div class="qk-paint__line">
        <PaintNumber :label="text('blur')" :value="value.blur" :min="0" :max="100" :disabled="disabled" @change="edit({ blur: $event })" />
        <PaintNumber :label="text('distance')" :value="value.distance" :min="0" :max="200" :disabled="disabled" @change="edit({ distance: $event })" />
        <PaintNumber :label="text('angle')" :value="value.direction" :min="0" :max="359" :disabled="disabled" @change="edit({ direction: $event })" />
      </div>
    </template>
  </div></EditorUISettingPopover>
</template>
