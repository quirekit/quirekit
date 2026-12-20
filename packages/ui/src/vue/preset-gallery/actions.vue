<script setup lang="ts">
import { ref, useId } from 'vue';
import { navigatePresetGallery } from '../../components/preset-gallery/navigation';
import type { QuireKitPresetGalleryItem, QuireKitPresetGalleryItemSlotProps } from '../../components/preset-gallery';
import type { PresetActionCardsProps, PresetActionCardsSlots } from './types';
import QuireIcon from '../icon/icon.vue';
import QuireEmptyState from '../empty-state/empty-state.vue';
import { useQuireKitMessages } from '../locale-provider/context';
const props = defineProps<PresetActionCardsProps>();
const emit = defineEmits<{
  /** Submit a card without activating any of its actions. */ select: [value: string];
  /** Track the focused candidate without selecting it. */ highlight: [value: string];
  /** A draggable card started a native drag; the host fills its data transfer. */ dragstart: [event: DragEvent, value: string];
}>();
defineSlots<PresetActionCardsSlots>();
const text = useQuireKitMessages('presetGallery');
const root = ref<HTMLElement>(), id = `qk-preset-actions-${useId()}`;

/** @param item - Visible choice. @returns Consistent state for preview and independent actions. */
function context(item: QuireKitPresetGalleryItem): QuireKitPresetGalleryItemSlotProps {
  return { item, selected: props.value === item.value, highlighted: props.highlighted === item.value, disabled: props.disabled || item.disabled === true };
}
/** @param event - Native button activation. @param item - Requested selection. */
function select(event: MouseEvent, item: QuireKitPresetGalleryItem): void {
  if (!event.defaultPrevented && event.button === 0 && !context(item).disabled) emit('select', item.value);
}
/** @param event - Key on the selection button, never on an action. @param index - Source card index. */
function navigate(event: KeyboardEvent, index: number): void {
  if (root.value) navigatePresetGallery(event, root.value, index, props.columns, props.disabled);
}
</script>
<template>
  <div ref="root" role="group" :aria-labelledby="`${id}-label`" class="qk-preset-gallery__management">
    <p :id="`${id}-label`" :class="['qk-preset-gallery__heading', hideLabel && 'qk-listbox__visually-hidden']">{{ label }}</p>
    <div class="qk-preset-gallery__grid qk-preset-gallery__grid--actions" :style="maxHeight ? { maxHeight, overflowY: 'auto' } : undefined">
      <div v-for="(item, index) in items" :key="item.value" class="qk-preset-gallery__card">
        <button type="button" class="qk-preset-gallery__select" :aria-label="item.label" :aria-pressed="value === item.value"
          :aria-describedby="item.description ? `${id}-${index}-description` : undefined" :disabled="context(item).disabled"
          :draggable="draggable && !context(item).disabled ? 'true' : undefined" @dragstart="emit('dragstart', $event, item.value)"
          @click="select($event, item)" @focus="emit('highlight', item.value)" @keydown="navigate($event, index)">
          <span class="qk-preset-gallery__card-heading">
            <QuireIcon name="check" class="qk-preset-gallery__check" :data-selected="value === item.value ? '' : undefined" />
            <span class="qk-preset-gallery__label" :data-selected="value === item.value ? '' : undefined">{{ item.label }}</span>
          </span>
          <span class="qk-preset-gallery__preview" aria-hidden="true"><slot name="preview" v-bind="context(item)"><span class="qk-preset-gallery__sample">Aa</span></slot></span>
          <span v-if="item.description" :id="`${id}-${index}-description`" class="qk-preset-gallery__description">{{ item.description }}</span>
        </button>
        <div class="qk-preset-gallery__actions"><slot name="actions" v-bind="context(item)" /></div>
      </div>
    </div>
    <slot v-if="!items.length" name="empty"><QuireEmptyState :title="text.empty" size="sm" /></slot>
  </div>
</template>
