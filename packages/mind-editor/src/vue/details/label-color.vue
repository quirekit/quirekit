<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { QuireColorEditor, QuireColorPickerRoot, QuireIcon, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger, QuireToggleGroup } from "@quirekit/ui/vue";
import type { MindMapLabelColor } from "@quirekit/mind-map";
import { mindLabelColorChoices } from "../../ui/details/choices";
import { useMindEditorMessages } from "../messages";
const { t } = useMindEditorMessages();
const props = defineProps<{ /** Label being coloured. */ readonly label: string; /** Its current colour; absent for the default. */ readonly color?: MindMapLabelColor | undefined;
  /** Whether the colour can only be read. */ readonly disabled?: boolean }>();
const emit = defineEmits<{ /** Picked preset name, `#rrggbb`, or `default`. */ pick: [choice: string] }>();
const open = ref(false), custom = ref(false), draft = ref("");
const choices = computed(() => mindLabelColorChoices(t, props.color));
watch(open, visible => { if (visible) { custom.value = choices.value.value === "custom"; draft.value = choices.value.fill; } });
/** @param value - Pressed choice. A preset is final; the custom choice opens the editor in place. */
function pick(value: readonly string[]): void {
  const choice = value[0];
  if (choice === "custom") { custom.value = true; return; }
  open.value = false;
  if (choice && choice !== choices.value.value) emit("pick", choice);
}
</script>

<template>
  <QuirePopoverRoot v-model:open="open">
    <QuirePopoverTrigger as-child>
      <button type="button" class="qk-mind-editor__label-color" :disabled="disabled" :aria-label="t('labelColor', { label })" :title="t('labelColor', { label })"><span class="qk-mind-editor__label-dot" :style="{ background: choices.fill }" /></button>
    </QuirePopoverTrigger>
    <QuirePopoverContent :show-arrow="false">
      <div class="qk-mind-editor__label-palette">
        <QuireToggleGroup :label="t('labelColor', { label })" :items="choices.items" :model-value="[custom ? 'custom' : choices.value]" :deselectable="false" variant="ghost" size="sm" :columns="8" @update:model-value="pick">
          <template #item="{ item, pressed }">
            <span v-if="choices.items.find(choice => choice.value === item.value)?.fill" :class="['qk-mind-editor__label-swatch', pressed && 'qk-mind-editor__marker-icon--selected']" :title="item.label" :style="{ background: choices.items.find(choice => choice.value === item.value)?.fill }" />
            <span v-else class="qk-mind-editor__label-custom" :title="item.label"><QuireIcon name="colorScheme" :size="16" /></span>
          </template>
        </QuireToggleGroup>
        <QuireColorPickerRoot v-if="custom" v-model="draft" inline @value-change-end="emit('pick', $event)">
          <QuireColorEditor :label="t('customColor')" :show-alpha="false" />
        </QuireColorPickerRoot>
        <p class="qk-mind-editor__outline-note">{{ t('labelColorHelp') }}</p>
      </div>
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
