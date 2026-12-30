<script setup lang="ts">
import { defaultControlSize } from "../../components/control";
import { Tabs } from "@ark-ui/vue/tabs";
import { focusSelectedTab, requestTabClose, type QuireKitTabsClosing } from "../../components/tabs/close";
import { connectTabReveal } from "../../components/tabs/scroll";
import { useQuireKitMessages } from "../locale-provider/context";
import QuireIcon from "../icon/icon.vue";
import { computed, nextTick, ref, shallowRef, watch, watchPostEffect, type FunctionalComponent } from "vue";
import type {
  QuireKitTabsActivationMode,
  QuireKitTabsItem,
  QuireKitTabsOrientation,
  QuireKitTabsSize
} from "../../components/tabs";

/** Vue Tabs 的公开属性。 */
interface Props {
  /** tablist 的可访问名称。 */
  readonly label: string;
  /** Render internal panels; false requires each item to name its external panelId. */
  readonly renderPanels?: boolean;
  /** Allow horizontal triggers to wrap, using a selected background on each row. */
  readonly wrap?: boolean;
  /** 面板留白；none 用于内部内容已管理留白的组合场景。 */
  readonly contentPadding?: "default" | "none";
  /** 按 DOM 顺序渲染的稳定页签。 */
  readonly items: readonly QuireKitTabsItem[];
  /** 未受控使用时的初始页签；省略时选中第一个可用页签。 */
  readonly defaultValue?: string;
  /** 页签布局和方向键导航方向。 */
  readonly orientation?: QuireKitTabsOrientation;
  /** 页签高度与排版尺寸。 */
  readonly size?: QuireKitTabsSize;
  /** 聚焦页签时自动选中，或等待 Enter/Space 手动确认。 */
  readonly activationMode?: QuireKitTabsActivationMode;
  /** 键盘导航是否从末项循环至首项。 */
  readonly loopFocus?: boolean;
  /** 是否延迟挂载尚未访问的面板。 */
  readonly lazyMount?: boolean;
  /** 面板退出时是否卸载其内容。 */
  readonly unmountOnExit?: boolean;
}

/** 页签标签插槽的稳定上下文。 */
interface TriggerSlotProps {
  /** 当前页签合同。 */
  readonly item: QuireKitTabsItem;
  /** 当前页签是否已选中。 */
  readonly selected: boolean;
}

/** 页签面板插槽的稳定上下文。 */
interface ContentSlotProps {
  /** 当前页签合同。 */
  readonly item: QuireKitTabsItem;
  /** 当前面板是否处于选中状态。 */
  readonly selected: boolean;
}

/** Tabs 的可替换内容位置。 */
interface Slots {
  /** 替换页签的可见标签。 */
  readonly trigger?: (props: TriggerSlotProps) => unknown;
  /** 替换每个页签面板内容。 */
  readonly content?: (props: ContentSlotProps) => unknown;
}

const props = withDefaults(defineProps<Props>(), {
  renderPanels: true,
  contentPadding: "default",
  orientation: "horizontal",
  size: defaultControlSize,
  activationMode: "automatic",
  loopFocus: true,
  lazyMount: false,
  unmountOnExit: false
});
const emit = defineEmits<{
  /** Explicit button activation, including re-selecting the current tab. */
  triggerClick: [value: string, event: MouseEvent];
  /** 用户要求关闭页签；使用方从 items 移除后，相邻页签自动接替选中。 */
  close: [value: string];
}>();
const selectedValue = defineModel<string | undefined>();
defineSlots<Slots>();

const initialValue = computed(() => (
  props.defaultValue ?? props.items.find((item) => item.disabled !== true)?.value
));
const currentValue = computed(() => selectedValue.value ?? initialValue.value);
// Ark 5.39 presence only records a visit after present changes, so an initially
// selected lazy panel can be destroyed on its first exit. Keep Ark's panel/focus
// ownership and apply the public mount policy to slot contents instead.
const visited = ref(new Set<string>());
watch(currentValue, value => {
  if (value !== undefined) visited.value.add(value);
}, { immediate: true });
const list = shallowRef<{ $el:HTMLElement }>();
watchPostEffect(onCleanup => {
  if (list.value?.$el) onCleanup(connectTabReveal(list.value.$el));
});
const optionalRootProps = computed(() => ({
  ...(selectedValue.value === undefined ? {} : { modelValue: selectedValue.value }),
  ...(initialValue.value === undefined ? {} : { defaultValue: initialValue.value })
}));

/** 把 Ark 的下一值同步给可选的 v-model。 */
function updateValue(value: string): void {
  selectedValue.value = value;
}

const text = useQuireKitMessages("tabs");
let closing: QuireKitTabsClosing | undefined;

/**
 * 通知使用方关闭页签，并记下关闭前的邻居和焦点。
 * @param item - 要关闭的页签；不可关闭或已禁用时忽略。
 */
function requestClose(item: QuireKitTabsItem): void {
  if (!closable(item)) return;
  closing = requestTabClose(props.items, item.value, list.value?.$el);
  emit("close", item.value);
}

/**
 * 判断页签是否带关闭入口。
 * @param item - 页签。
 * @returns 可关闭且未禁用。
 */
function closable(item: QuireKitTabsItem): boolean {
  return item.closable === true && item.disabled !== true;
}

/** 不可关闭的页签直接作为 tablist 的子元素。 */
const Unwrapped: FunctionalComponent = (_, { slots }) => slots.default?.();

/**
 * 可关闭页签外层的属性；presentation 让 tab 仍归属于 tablist。
 * @param item - 页签。
 * @returns 类名、角色与中键关闭。
 */
function itemAttributes(item: QuireKitTabsItem): Record<string, unknown> {
  return {
    class: "qk-tabs__item", role: "presentation",
    onMousedown: preventAutoscroll, onAuxclick: (event: MouseEvent) => closeWithMiddleButton(item, event)
  };
}

/** @param event - 中键按下时阻止浏览器进入自动滚动。 */
function preventAutoscroll(event: MouseEvent): void {
  if (event.button === 1) event.preventDefault();
}

/**
 * 中键点击关闭页签。
 * @param item - 指针所在的页签。
 * @param event - 非主键点击。
 */
function closeWithMiddleButton(item: QuireKitTabsItem, event: MouseEvent): void {
  if (event.button === 1) requestClose(item);
}

watch(() => props.items, async items => {
  if (!closing || items.some(item => item.value === closing!.value)) return;
  const { value, next, focused } = closing;
  closing = undefined;
  if (currentValue.value === value && next !== undefined) selectedValue.value = next;
  if (!focused) return;
  await nextTick();
  focusSelectedTab(list.value?.$el);
}, { deep: 1 });
</script>

<template>
  <Tabs.Root
    v-bind="optionalRootProps"
    :data-external="!renderPanels || undefined"
    :orientation="orientation"
    :activation-mode="activationMode"
    :loop-focus="loopFocus"
    :class="['qk-tabs', `qk-tabs--${orientation}`]"
    @update:model-value="updateValue"
  >
    <Tabs.List
      ref="list"
      :aria-label="label"
      :class="['qk-tabs__list', `qk-tabs__list--${orientation}`, { 'qk-tabs__list--wrap': wrap && orientation === 'horizontal' }]"
    >
      <component
        :is="closable(item) ? 'div' : Unwrapped"
        v-for="item in items"
        :key="item.value"
        v-bind="closable(item) ? itemAttributes(item) : {}"
      >
        <Tabs.Trigger
          :value="item.value"
          v-bind="item.panelId ? { 'aria-controls': item.panelId } : {}"
          :disabled="item.disabled"
          :aria-keyshortcuts="closable(item) ? 'Delete' : undefined"
          @click="emit('triggerClick', item.value, $event)"
          @keydown.delete.exact="$event.key === 'Delete' && requestClose(item)"
          :class="['qk-tabs__trigger', `qk-tabs__trigger--${size}`, { 'qk-tabs__trigger--wrap': wrap && orientation === 'horizontal', 'qk-tabs__trigger--closable': closable(item) }]"
        >
          <slot name="trigger" :item="item" :selected="currentValue === item.value">
            {{ item.label }}
          </slot>
        </Tabs.Trigger>
        <button
          v-if="closable(item)"
          type="button"
          tabindex="-1"
          class="qk-tabs__close"
          :aria-label="text.close(item.label)"
          @mousedown.prevent
          @click="requestClose(item)"
        >
          <QuireIcon name="close" :size="12" />
        </button>
      </component>
      <Tabs.Indicator v-if="!wrap || orientation === 'vertical'" class="qk-tabs__indicator" />
    </Tabs.List>

    <div v-if="renderPanels" class="qk-tabs__panels">
      <Tabs.Content
        v-for="item in items"
        :key="item.value"
        :value="item.value"
        class="qk-tabs__content"
        :data-padding="contentPadding"
      >
        <slot v-if="(!lazyMount || visited.has(item.value)) && (!unmountOnExit || currentValue === item.value)" name="content" :item="item" :selected="currentValue === item.value">
          {{ item.content }}
        </slot>
      </Tabs.Content>
    </div>
  </Tabs.Root>
</template>
