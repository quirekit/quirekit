<script setup lang="ts">
import QuireIcon from "../icon/icon.vue";
import { defaultControlSize } from "../../components/control";
import { useQuireOverlayHost } from "../overlay-provider";
import QuireThemePortal from "../theme-provider/portal.vue";
import { ColorPicker } from "@ark-ui/vue/color-picker";
import { Popover } from "@ark-ui/vue/popover";
import { computed, ref, shallowRef, watch, type ComponentPublicInstance } from "vue";
import { useAdaptivePresentation } from "../shared/task/presentation/use-adaptive-presentation";
import QuireColorPickerSheet from "./sheet.vue";
import type {
  QuireKitColorPickerProps
} from "../../components/color-picker";
import QuireColorEditor from "./color-editor.vue";
import QuireColorPalette from "./color-palette.vue";
import QuireColorPickerRoot from "./color-picker-root.vue";
import { useColorResetState } from "./use-reset-state";
import { useModalPortal } from "../shared/surface/modal/portal";
import { useSurfaceDepth } from "../shared/surface/stack";
import { useQuireKitMessages } from "../locale-provider/context";

/** 开箱即用 Color Picker 的公开事件。 */
interface Emits {
  /** 同步受控 CSS 颜色字符串。 */
  "update:modelValue": [value: string];
  /** 同步当前是否为无颜色。 */
  "update:resetActive": [value: boolean];
  /** 同步受控浮层状态。 */
  "update:open": [open: boolean];
  /** 连续颜色预览。 */
  valueChange: [value: string];
  /** 一次颜色交互结束。 */
  valueChangeEnd: [value: string];
  /** 用户提交快捷或精确颜色。 */
  commit: [value: string];
  /** 用户请求清除颜色语义。 */
  reset: [];
}

/** 外层 Color Picker 的可替换触发器插槽。 */
interface Slots {
  /** 替换默认触发器；使用关联当前颜色面板的触发器组件。 */
  readonly trigger?: (props: { readonly reset: boolean; readonly value: string }) => unknown;
}

// 显式保留 undefined，避免 Vue 把缺省 Boolean prop 强制转换为 false 并误入受控模式。
const props = withDefaults(defineProps<QuireKitColorPickerProps>(), {
  open: undefined as never,
  resetActive: undefined,
  defaultValue: "#1677FF",
  defaultOpen: false,
  size: defaultControlSize,
  placement: "bottom-start",
  recentColors: () => [],
  allowReset: true,
  showMore: true,
  showAlpha: true,
  showEyedropper: true,
  inputFormats: () => ["hex", "rgb", "hsl", "hsb"],
  defaultInputFormat: "hex",
  portalled: true,
  disabled: false
});
const portal = useQuireOverlayHost(() => props.portalTarget);
const emit = defineEmits<Emits>();
defineSlots<Slots>();
const text = useQuireKitMessages("colorPicker");
const accessibleLabel = computed(() => props.label ?? text.value.label);

const editorOpen = ref(false);
const internalOpen = ref(props.defaultOpen);
const visible = computed(() => props.open ?? internalOpen.value);
const control = shallowRef<ComponentPublicInstance>();
const owner = computed<HTMLElement | undefined>(() => control.value?.$el);
const surface = useAdaptivePresentation(owner, () => "auto");
const bottom = computed(() => surface.resolved.value === "bottom");
const sheetMounted = computed(() => bottom.value && surface.phase.value !== "closed");
const { hasModalOwner, disabled: portalDisabled } = useModalPortal(() => props.portalled, () => visible.value);
const depthStyle = useSurfaceDepth();

// Keep the accepted surface through keyboard resizes and the drawer's exit.
watch([visible, surface.ready], ([open]) => {
  if (open) {
    // A quick reopen can reuse the drawer before its previous exit finishes.
    editorOpen.value = false;
    surface.open();
  } else {
    surface.close();
    if (!bottom.value) surface.completeExit("desktop", surface.epoch.value);
  }
});
watch([visible, sheetMounted], ([open, mounted]) => {
  if (!open && !mounted) editorOpen.value = false;
});
const { resetActive, setResetActive } = useColorResetState(() => props.resetActive, value => emit("update:resetActive", value));
const internalValue = ref(props.modelValue ?? props.defaultValue);
const optionalRootBindings = computed(() => ({
  ...(props.name === undefined ? {} : { name: props.name })
}));
const palette = computed(() => ({
  ...(props.colors === undefined ? {} : { colors: props.colors }),
  recentColors: props.recentColors,
  resetLabel: props.resetLabel,
  allowReset: props.allowReset,
  showMore: props.showMore,
  resetActive: resetActive.value
}));
const editor = computed(() => ({
  showAlpha: props.showAlpha,
  showEyedropper: props.showEyedropper,
  inputFormats: props.inputFormats,
  defaultInputFormat: props.defaultInputFormat,
  formatContentAttributes: props.formatContentAttributes
}));

// 面板宽度跟随最宽一行色板，固定小色板不留空白。
const contentStyle = computed(() => props.colors === undefined
  ? {}
  : { "--qk-color-picker-columns": Math.max(1, ...props.colors.map(row => row.length)) });

/** @returns 当前受控或非受控 CSS 颜色值。 */
function currentValue(): string {
  return props.modelValue ?? internalValue.value;
}

/**
 * 同步颜色值并维持非受控回退。
 *
 * @param value - Root 返回的稳定 CSS 颜色字符串。
 */
function updateValue(value: string): void {
  setResetActive(false);
  internalValue.value = value;
  emit("update:modelValue", value);
}

watch(() => props.modelValue, (value, previousValue) => {
  if (value !== previousValue && props.resetActive === undefined) setResetActive(false);
});

/**
 * 关闭后把下一次打开恢复到快捷色板。
 *
 * @param open - Root machine 的最新打开状态。
 */
function updateOpen(open: boolean): void {
  internalOpen.value = open;
  emit("update:open", open);
}

/** 从精确颜色编辑器返回快捷色板。 */
function closeEditor(): void {
  editorOpen.value = false;
}

/** @returns The actual trigger, including one supplied by the host toolbar. */
function trigger(): HTMLElement | null {
  return owner.value?.querySelector<HTMLElement>('[data-part="trigger"]') ?? null;
}

/** 表达无颜色语义并同步外层触发器的可见状态。 */
function resetValue(): void {
  setResetActive(true);
  emit("reset");
}

/** @param value - Selected quick color, including reselecting the previous editable color. */
function commitPaletteColor(value: string): void {
  setResetActive(false);
  emit("commit", value);
}
</script>

<template>
  <QuireColorPickerRoot
    v-bind="optionalRootBindings"
    :model-value="props.modelValue === undefined ? internalValue : props.modelValue"
    :default-value="props.defaultValue"
    :open="surface.ready.value && visible"
    :inline="sheetMounted && visible"
    :placement="props.placement"
    :disabled="props.disabled"
    @update:model-value="updateValue"
    @update:open="updateOpen"
    @value-change="emit('valueChange', $event)"
    @value-change-end="emit('valueChangeEnd', $event); emit('commit', $event)"
  >
    <ColorPicker.Control ref="control">
      <slot
        v-if="$slots.trigger"
        name="trigger"
        :value="currentValue()"
        :reset="resetActive"
      />
      <ColorPicker.Trigger
        v-else
        :aria-label="accessibleLabel"
        :class="['qk-color-picker__trigger', `qk-color-picker__trigger--${props.size}`]"
      >
        <slot name="trigger" :value="currentValue()" :reset="resetActive">
          <span v-if="resetActive" class="qk-color-picker__trigger-none" />
          <template v-else>
            <ColorPicker.TransparencyGrid class="qk-color-picker__trigger-grid" />
            <ColorPicker.ValueSwatch respect-alpha class="qk-color-picker__trigger-swatch" />
          </template>
        </slot>
      </ColorPicker.Trigger>
      <ColorPicker.HiddenInput />
    </ColorPicker.Control>

    <QuireColorPickerSheet
      v-if="sheetMounted"
      :open="visible" :editor="editorOpen" :anchor-el="trigger" :title="accessibleLabel"
      :portal-target="portal.target.value" :portalled="props.portalled"
      @back="closeEditor" @update:open="updateOpen"
      @exit-complete="surface.completeExit('bottom', surface.epoch.value)"
    >
      <!-- Only the drawer owns visibility and exit. ColorPicker.Content would
           register the inner element as the drawer's animation target. -->
      <ColorPicker.Context v-slot="api">
        <div
          v-bind="{ ...api.getContentProps(), ...props.contentAttributes, hidden: false, role: undefined }"
          :data-editor-open="String(editorOpen)" :style="contentStyle"
        >
          <QuireColorEditor v-if="editorOpen" v-bind="editor" />
          <QuireColorPalette
            v-else v-bind="palette" :close-on-commit="false"
            @more="editorOpen = true" @commit="commitPaletteColor($event); updateOpen(false)" @reset="resetValue(); updateOpen(false)"
          />
        </div>
      </ColorPicker.Context>
    </QuireColorPickerSheet>
    <Teleport v-else-if="!bottom" :to="portal.target.value" :disabled="portalDisabled || !surface.ready.value">
      <QuireThemePortal>
        <ColorPicker.Positioner :class="['qk-color-picker__positioner', hasModalOwner && 'qk-color-picker__positioner--modal']" :style="depthStyle">
          <ColorPicker.Content
            v-bind="props.contentAttributes"
            :aria-label="accessibleLabel"
            :class="[
              'qk-color-picker__content',
              editorOpen && 'qk-color-picker__content--editor'
            ]"
            :data-editor-open="editorOpen ? 'true' : 'false'"
            :style="contentStyle"
          >
            <!-- Keep the color machine's DOM descendants, but let the nested layer
                 measure, flip and dismiss independently of the palette. When neither
                 side fits, allow overlap so the editor stays inside the viewport. -->
            <Popover.Root
              v-model:open="editorOpen"
              :portalled="false"
              :positioning="{ strategy: portal.strategy.value ?? 'fixed', placement: 'right-start', gutter: 2, flip: ['left-start'], slide: true, overlap: true }"
              lazy-mount
              unmount-on-exit
            >
              <Popover.Anchor as-child>
                <QuireColorPalette
                  v-bind="palette"
                  :close-on-commit="true"
                  @commit="commitPaletteColor"
                  @reset="resetValue"
                >
                  <template #more="{ disabled }">
                    <Popover.Trigger class="qk-color-picker__more" :disabled="disabled">
                      <span>{{ text.more }}</span>
                      <QuireIcon class="qk-color-picker__more-icon" name="chevronRight" />
                    </Popover.Trigger>
                  </template>
                </QuireColorPalette>
              </Popover.Anchor>
              <Popover.Positioner class="qk-color-picker__editor-positioner">
                <Popover.Content class="qk-color-picker__editor-panel" :aria-label="text.more">
                  <QuireColorEditor
                    v-bind="editor"
                    show-back
                    @back="closeEditor"
                  />
                </Popover.Content>
              </Popover.Positioner>
            </Popover.Root>
          </ColorPicker.Content>
        </ColorPicker.Positioner>
      </QuireThemePortal>
    </Teleport>
  </QuireColorPickerRoot>
</template>
