<script setup lang="ts">
import { selectDefaults } from "../../shared/defaults";
import { useQuireOverlayHost } from "../overlay-provider";
import { selectSurface } from "../../shared/controls";
import { useSurfaceDepth } from "../shared/surface/stack";
import QuireThemePortal from "../theme-provider/portal.vue";
import type { QuireKitListDensity } from "../../components/control";

import { Select, createListCollection } from "@ark-ui/vue/select";
import { computed, inject, onMounted, ref, watch, type HTMLAttributes } from "vue";
import type {
  QuireKitSelectBorder,
  QuireKitSelectItem,
  QuireKitSelectLength,
  QuireKitSelectPlacement,
  QuireKitSelectSize
} from "../../components/select";
import { toolbarContextKey } from "../toolbar/context";
import { useToolbarItem } from "../toolbar/use-toolbar-item";
import QuireIcon from "../icon/icon.vue";
import { chordText, keyLabel } from "../../components/kbd/labels";
import { useModalPortal } from "../shared/surface/modal/portal";
import { useQuireKitMessages } from "../locale-provider/context";

/** 单选表单控件的公开属性。 */
interface Props {
  /** 受控的单个语义值。 */
  readonly modelValue?: string;
  /** 非受控模式的初始值。 */
  readonly defaultValue?: string;
  /** 按稳定顺序渲染的可用选项。 */
  readonly items: readonly QuireKitSelectItem[];
  /** 尚未选择时显示的提示；省略时取自语言包。 */
  readonly placeholder?: string | undefined;
  /** 触发器与列表的可访问名称。 */
  readonly label: string;
  /** Register the trigger as a button in its enclosing Toolbar when mounted. */
  readonly toolbarItem?: boolean;
  /** 控件高度和排版尺寸。 */
  readonly size?: QuireKitSelectSize;
  /** Trigger appearance; text is a borderless action suitable for toolbars. Defaults to outline. */
  readonly variant?: "outline" | "text";
  /** Independent list density; defaults to compact for xs/sm/md triggers and regular otherwise. */
  readonly contentDensity?: QuireKitListDensity;
  /** 触发器的 CSS 宽度。 */
  readonly width?: QuireKitSelectLength;
  /** 浮层的独立 CSS 宽度；省略时跟随触发器。 */
  readonly contentWidth?: QuireKitSelectLength;
  /** 附加到浮层内容的主题、语言和归属属性。 */
  readonly contentProps?: HTMLAttributes;
  /** 浮层的可选边界强度；默认不显示边框。 */
  readonly border?: QuireKitSelectBorder;
  /** 浮层的首选方位。 */
  readonly placement?: QuireKitSelectPlacement;
  /** 是否把浮层传送到 body。 */
  readonly portalled?: boolean;
  /** 浮层在自身普通或模态层上额外抬高的层数；嵌套在其他浮层里时会自动抬高，通常不需要设置。 */
  readonly layerOffset?: number;
  /** 是否禁用整个控件。 */
  readonly disabled?: boolean;
  /** 是否以错误状态呈现。 */
  readonly invalid?: boolean;
  /** 是否要求原生表单提交一个值。 */
  readonly required?: boolean;
  /** 是否允许聚焦但禁止修改值。 */
  readonly readOnly?: boolean;
  /** 原生隐藏 select 的字段名。 */
  readonly name?: string;
  /** 原生隐藏 select 关联的 form id。 */
  readonly form?: string;
}

/** 单选表单控件的公开事件。 */
interface Emits {
  /** 同步受控的单个语义值。 */
  "update:modelValue": [value: string | undefined];
  /** 用户完成一次值选择。 */
  valueChange: [value: string | undefined];
}

/** 自定义选项内容时获得的稳定上下文。 */
interface ItemSlotProps {
  /** 当前渲染的选项。 */
  readonly item: QuireKitSelectItem;
}

/** Select 的可替换内容位置。 */
interface Slots {
  /** 替换选项的可见内容，保留可访问名称。 */
  readonly item?: (props: ItemSlotProps) => unknown;
  /** 触发器中值文字前的内容，例如所选项的图标。 */
  readonly leading?: () => unknown;
}

const portal = useQuireOverlayHost();
const props = withDefaults(defineProps<Props>(), { ...selectDefaults });
const text = useQuireKitMessages("select");
const toolbar = props.toolbarItem ? inject(toolbarContextKey, null) : null;
const item = toolbar ? useToolbarItem(() => props.disabled) : undefined;

/** @param event Move before the closed Select consumes horizontal arrows for value changes. */
function navigateToolbar(event: KeyboardEvent): void {
  if (!item || selectOpen.value || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return;
  if (toolbar?.moveFocus(item.id, event.key)) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}

/** @param trigger Ark exposes the native trigger through its Vue component root. */
function bindToolbarTrigger(trigger: unknown): void {
  if (!item) return;
  const button = trigger && typeof trigger === "object" && "$el" in trigger ? trigger.$el : trigger;
  item.element.value = button instanceof HTMLButtonElement ? button : null;
}

const toolbarBindings = computed(() => item && ({
  ref: bindToolbarTrigger, "data-qk-toolbar-item": item.id,
  tabindex: item.tabIndex.value, onFocus: item.handleFocus, onKeydownCapture: navigateToolbar
}));
const emit = defineEmits<Emits>();
defineSlots<Slots>();

const internalValue = ref(props.modelValue ?? props.defaultValue);
const open = defineModel<boolean | undefined>("open", { default: undefined });
const internalOpen = ref(false);
const selectOpen = computed({
  get: () => open.value ?? internalOpen.value,
  set: (value: boolean) => {
    internalOpen.value = value;
    open.value = value;
  }
});
const { hasModalOwner: ownedByModal, disabled: portalDisabled } = useModalPortal(() => props.portalled, () => selectOpen.value);
// Async SSR boundaries must claim their own inline content before moving it to body.
// Otherwise a faster sibling Select can consume this instance’s global portal anchor.
const mounted = ref(false);
onMounted(() => { mounted.value = true; });
const collection = computed(() => createListCollection({
  items: [...props.items],
  itemToString: (item) => item.label,
  itemToValue: (item) => item.value,
  isItemDisabled: (item) => item.disabled === true
}));
const selectedValues = computed(() => {
  const value = props.modelValue ?? internalValue.value;
  return value === undefined ? [] : [value];
});
const optionalRootBindings = computed(() => ({
  ...(props.name === undefined ? {} : { name: props.name }),
  ...(props.form === undefined ? {} : { form: props.form })
}));
// The root contains the absolutely positioned native select, so it never extends a scrolling ancestor.
const triggerStyle = computed(() => ({ width: props.width }));
const contentStyle = computed(() => ({ width: props.contentWidth ?? props.width }));
const surface = computed(() => selectSurface(props, ownedByModal));
const depthStyle = useSurfaceDepth();
const positioning = computed(() => ({
  ...(portal.strategy.value ? { strategy: portal.strategy.value } : {}),
  placement: props.placement,
  gutter: 4,
  sameWidth: props.contentWidth === undefined
}));

watch(() => props.modelValue, (value) => {
  if (value !== undefined) internalValue.value = value;
});

/**
 * 把 Ark 的单元素数组边界还原为公开的单值合同。
 *
 * @param values - Ark Select machine 返回的选择数组。
 */
function updateValue(values: string[]): void {
  const value = values[0];
  selectOpen.value = false;
  internalValue.value = value;
  emit("update:modelValue", value);
  emit("valueChange", value);
}
</script>

<template>
  <Select.Root class="qk-layout-relative" :style="triggerStyle"
    v-bind="optionalRootBindings"
    :collection="collection"
    :model-value="selectedValues"
    :open="selectOpen"
    :disabled="disabled"
    :invalid="invalid"
    :required="required"
    :read-only="readOnly"
    :close-on-select="true"
    :lazy-mount="true"
    :unmount-on-exit="true"
    :positioning="positioning"
    @update:model-value="updateValue"
    @update:open="selectOpen = $event"
  >
    <Select.Control class="qk-select__control">
      <Select.Trigger
        v-bind="toolbarBindings"
        :aria-label="label"
        :data-variant="variant"
        :class="['qk-select__trigger', `qk-select__trigger--${size}`]"
      >
        <span v-if="$slots.leading" class="qk-select__leading" aria-hidden="true"><slot name="leading" /></span>
        <Select.ValueText :placeholder="placeholder ?? text.placeholder" class="qk-select__value" />
        <Select.Indicator class="qk-select__indicator">
          <QuireIcon name="chevronDown" :size="16" />
        </Select.Indicator>
      </Select.Trigger>
    </Select.Control>

    <Teleport :to="portal.target.value" :disabled="portalDisabled || !mounted">
      <QuireThemePortal>
        <Select.Positioner :style="[depthStyle, surface.positionerStyle]" :class="surface.positionerClass">
          <Select.Content
            v-bind="contentProps"
            :aria-label="label"
            :style="[contentProps?.style, contentStyle]"
            :class="surface.contentClass"
          >
            <Select.List class="qk-select__list">
              <Select.Item
                v-for="item in items"
                :key="item.value"
                :item="item"
                class="qk-select__item"
              >
                <Select.ItemText class="qk-select__item-label">
                  <slot name="item" :item="item">{{ item.label }}</slot>
                </Select.ItemText>
                <kbd v-if="item.shortcut?.length" class="qk-select__item-shortcut" :aria-label="keyLabel(item.shortcut)">{{ chordText(item.shortcut) }}</kbd>
                <Select.ItemIndicator class="qk-select__item-indicator">
                  <QuireIcon name="check" :size="16" />
                </Select.ItemIndicator>
              </Select.Item>
            </Select.List>
          </Select.Content>
        </Select.Positioner>
      </QuireThemePortal>
    </Teleport>
    <Select.HiddenSelect />
  </Select.Root>
</template>
