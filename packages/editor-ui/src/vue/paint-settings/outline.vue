<script setup lang="ts">
import { QuireField, QuireSegmented, QuireSelect } from "@quirekit/ui/vue";
import {
  defaultPaintOutline, describePaintOutline, paintCompounds, paintDashes, paintMessage, paintOpacity, paintOutlineKinds, paintTransparency,
  type PaintLocale, type PaintMessage, type PaintOutline
} from "../../paint-settings";
import EditorUISettingPopover from "../setting-popover/setting-popover.vue";
import PaintColor from "./color.vue";
import PaintNumber from "./number.vue";
const props = defineProps<{
  /** Language of the labels. */
  locale: PaintLocale;
  /** Current outline, null for none; undefined when several differ. */
  value: PaintOutline | null | undefined;
  /** Whether editing is blocked. */
  disabled?: boolean;
}>();
const emit = defineEmits<{
  /** New outline; null for none. */
  change: [outline: PaintOutline | null];
}>();
/** @param key - Label. @returns Its text. */
const text = (key: PaintMessage) => paintMessage(props.locale, key);
/** @param change - Changed properties. */
function edit(change: Partial<PaintOutline>): void { if (props.value) emit("change", { ...props.value, ...change }); }
</script>
<template>
  <EditorUISettingPopover :label="text('outline')" v-bind="describePaintOutline(locale, value)" :disabled="disabled"><div class="qk-paint">
    <QuireSegmented equal size="sm" :label="text('outline')" :items="paintOutlineKinds(locale)" :disabled="disabled"
      :model-value="value === undefined ? '' : value ? 'solid' : 'none'" @update:model-value="emit('change', $event === 'none' ? null : defaultPaintOutline)" />
    <template v-if="value">
      <div class="qk-paint__line">
        <PaintColor :label="text('color')" :value="value.color" :disabled="disabled" @change="edit({ color: $event })" />
        <PaintNumber :label="text('transparency')" :value="paintTransparency(value.opacity)" :min="0" :max="100" :disabled="disabled" @change="edit({ opacity: paintOpacity($event) })" />
      </div>
      <div class="qk-paint__line">
        <PaintNumber :label="text('width')" :value="value.width" :min="0.25" :max="100" :step="0.25" :disabled="disabled" @change="edit({ width: $event })" />
        <QuireField v-slot="{ controlProps }" :label="text('dash')" width="100%" :disabled="disabled">
          <QuireSelect v-bind="controlProps" :label="text('dash')" size="sm" width="100%" :items="paintDashes(locale, value.dash)" :model-value="value.dash"
            @update:model-value="edit({ dash: $event as PaintOutline['dash'] })" />
        </QuireField>
      </div>
      <QuireField v-if="value.compound" v-slot="{ controlProps }" :label="text('compound')" width="100%" :disabled="disabled">
        <QuireSelect v-bind="controlProps" :label="text('compound')" size="sm" width="100%" :items="paintCompounds(locale)" :model-value="value.compound"
          @update:model-value="edit({ compound: $event as NonNullable<PaintOutline['compound']> })" />
      </QuireField>
    </template>
  </div></EditorUISettingPopover>
</template>
