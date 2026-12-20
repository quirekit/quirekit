<script setup lang="ts">
import { ColorPicker, useColorPickerContext } from "@ark-ui/vue/color-picker";
import { computed } from "vue";
import type { QuireKitColorInputFormat } from "../../components/color-picker";
import QuireInputNumber from "../input-number/input-number.vue";
import { useQuireKitMessages } from "../locale-provider/context";

import { projectColorChannels, editColorChannel } from "../../components/color-picker/channels";
import type { NumericChannel } from "../../components/color-picker/types";

/** 颜色格式通道输入的公开属性。 */
interface Props {
  /** 当前显示的颜色输入格式。 */
  readonly format: QuireKitColorInputFormat;
}

const props = defineProps<Props>();
const text = useQuireKitMessages("colorPicker");
const picker = useColorPickerContext();
const inputState = computed(() => picker.value.getChannelInputProps({ channel: "hex" }));
const projectedChannels = computed(() => props.format === "hex" ? [] : projectColorChannels(props.format, picker.value.value));

/**
 * Preserves a complete HEX draft even when closing a popup removes the focused
 * field without a blur event. Partial input still belongs to the native field;
 * Ark retains responsibility for Enter/blur normalization and final commits.
 * @param event - Native channel input, including composition ownership.
 */
function previewHex(event: InputEvent): void {
  if (event.isComposing || inputState.value.disabled || inputState.value.readonly) return;
  const value = (event.target as HTMLInputElement).value.trim();
  if (!/^#?(?:[\da-f]{6}|[\da-f]{8})$/iu.test(value)) return;
  picker.value.setValue(value.startsWith("#") ? value : `#${value}`);
}

/**
 * 把目标颜色空间的一个通道写回同一 Ark machine。
 *
 * @param channel - 要更新的目标颜色通道。
 * @param value - InputNumber 返回的本地化数值字符串。
 */
function updateChannel(channel: NumericChannel, value: string): void {
  if (props.format === "hex" || inputState.value.disabled || inputState.value.readonly) return;
  const next = editColorChannel(props.format, picker.value.value, channel, value);
  if (next !== undefined) picker.value.setValue(next);
}
</script>

<template>
  <ColorPicker.ChannelInput
    v-if="format === 'hex'"
    channel="hex"
    :aria-label="text.hexValue"
    class="qk-color-picker__input"
    @input="previewHex"
  />
  <div v-else class="qk-color-picker__channel-inputs">
    <label
      v-for="item in projectedChannels"
      :key="item.channel"
      class="qk-color-picker__input-group"
    >
      <span>{{ item.label }}</span>
      <QuireInputNumber
        :model-value="String(item.value)"
        :disabled="Boolean(inputState.disabled)"
        :read-only="Boolean(inputState.readonly)"
        :label="`${format.toUpperCase()} ${item.label}`"
        :min="item.min"
        :max="item.max"
        :step="1"
        size="md"
        width="100%"
        :data-channel="item.channel"
        @update:model-value="updateChannel(item.channel, $event)"
      />
    </label>
  </div>
</template>
