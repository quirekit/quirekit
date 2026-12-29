<script setup lang="ts">
import type { QuireKitCommandListSlots } from "./slots";
import { computed, nextTick, ref, shallowRef, useId, watch } from "vue";
import { useQuireKitMessages } from "../locale-provider/context";
import { QuireMenu } from "../menu";
import { useCommandListFocus } from "./focus";
import {
  resolveQuireKitCommandListFocus
} from "../../components/command-list/navigation";
import { commandListBackKey, commandListMenu, commandListName, commandListRows, openCommandListBranch,
  type QuireKitCommandListBranch } from "../../components/command-list/nested";
import type {
  QuireKitCommandListMovement,
  QuireKitCommandListHandle,
  QuireKitCommandListProps
} from "../../components/command-list/types";

const props = withDefaults(defineProps<QuireKitCommandListProps>(), {
  surfaceClass: undefined
});
defineSlots<QuireKitCommandListSlots>();
const emit = defineEmits<{
  /** Reports one enabled feature-owned command activation. */
  select: [key: string];
}>();
const text = useQuireKitMessages("actionMenu");
/** Row whose options are open. */
const branch = shallowRef<QuireKitCommandListBranch>();
const rows = computed(() => commandListRows(props.items, branch.value, text.value.back));
const menu = computed(() => branch.value?.anchor && props.items.find(item => item.key === branch.value!.key && item.children));
/** Row to return to after leaving its page. */
let resume: string | undefined;
const buttons = shallowRef<HTMLButtonElement[]>([]);
const activeIndex = ref(0);
const descriptionId = `qk-command-description-${useId()}`;
const menuId = `qk-command-list-${useId()}`;
useCommandListFocus(() => props.focusOwner, menuId, () => rows.value[activeIndex.value] && !rows.value[activeIndex.value]?.disabled ? `${menuId}-${activeIndex.value}` : undefined);
defineExpose<QuireKitCommandListHandle>({ handleKeydown });

/**
 * Activates one enabled command through the feature-owned handler.
 *
 * @param index - Zero-based row position.
 */
function activate(index: number): void {
  const item = rows.value[index];
  if (item === undefined || item.disabled) return;
  activeIndex.value = index;
  if (item.key === commandListBackKey) turn(undefined);
  else if (item.children) open(index);
  else emit("select", item.key);
}

/** @param index - Row whose options open beside it or in place of the list. */
function open(index: number): void {
  const button = buttons.value[index]!;
  const next = openCommandListBranch(rows.value[index]!.key, button);
  if (!next.anchor) { turn(next); return; }
  // The menu returns focus to this row when it closes.
  if (!props.focusOwner) button.focus({ preventScroll: true });
  branch.value = next;
}

/** @param next - Page of options to show, or undefined for the list. */
function turn(next: QuireKitCommandListBranch | undefined): void {
  resume = next ? undefined : branch.value?.key;
  branch.value = next;
  if (!props.focusOwner) void nextTick(() => buttons.value[activeIndex.value]?.focus({ preventScroll: true }));
}

/** @param key - Option chosen in the side menu. */
function choose(key: string): void { branch.value = undefined; emit("select", key); }

/** @param event - Key pressed in the side menu; the arrow pointing back to its row closes it. */
function leave(event: KeyboardEvent): void {
  if (event.key !== (branch.value?.anchor?.placement === "left-start" ? "ArrowRight" : "ArrowLeft")) return;
  event.preventDefault();
  event.stopPropagation();
  branch.value = undefined;
}

/**
 * Moves roving focus through enabled menu commands.
 *
 * @param event - Browser key event dispatched by one menu row.
 * @param index - Current zero-based row position.
 */
function move(event: KeyboardEvent, index: number): void {
  if (event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const movement = resolveMovement(event.key);
  if (movement === undefined) {
    const item = rows.value[index];
    if (event.key === "ArrowRight" && item?.children && !item.disabled) { event.preventDefault(); event.stopPropagation(); open(index); }
    else if (event.key === "ArrowLeft" && branch.value) { event.preventDefault(); event.stopPropagation(); turn(undefined); }
    return;
  }
  event.preventDefault();
  const next = resolveQuireKitCommandListFocus(
    rows.value,
    index,
    movement
  );
  activeIndex.value = next;
  void nextTick(() => {
    const button = buttons.value[next];
    if (props.focusOwner) button?.scrollIntoView({ block: "nearest", inline: "nearest" });
    else button?.focus();
  });
}

/** @param event - Keyboard event forwarded by the native input owner. @returns Whether this enabled list consumed navigation or Enter. */
function handleKeydown(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
  if (!rows.value.some(item => !item.disabled)) return false;
  if (resolveMovement(event.key)) { move(event, activeIndex.value); return true; }
  if (event.key !== "Enter" || !rows.value[activeIndex.value] || rows.value[activeIndex.value]?.disabled) return false;
  event.preventDefault(); activate(activeIndex.value); return true;
}

/**
 * Maps supported browser keys to the linear menu contract.
 *
 * @param key - Browser keyboard key.
 * @returns Shared movement, when the menu owns this key.
 */
function resolveMovement(
  key: string
): QuireKitCommandListMovement | undefined {
  if (key === "ArrowUp") return "previous";
  if (key === "ArrowDown") return "next";
  if (key === "Home") return "home";
  if (key === "End") return "end";
  return undefined;
}

/** Synchronizes the one Tab stop with checked and enabled command state. */
function synchronizeActiveIndex(): void {
  const checked = rows.value.findIndex((item) => (
    item.checked === true && !item.disabled
  ));
  if (checked >= 0) {
    activeIndex.value = checked;
    return;
  }
  const current = rows.value[activeIndex.value];
  if (current !== undefined && !current.disabled) return;
  activeIndex.value = rows.value.findIndex((item) => !item.disabled);
  if (activeIndex.value < 0) activeIndex.value = 0;
}

watch(rows, (items, previous) => {
  const key = resume ?? previous?.[activeIndex.value]?.key;
  resume = undefined;
  const retained = items.findIndex(item => item.key === key && !item.disabled);
  activeIndex.value = retained >= 0 ? retained : 0;
  synchronizeActiveIndex();
}, { immediate: true });
</script>

<template>
  <div
    class="qk-menu qk-command-list"
    :class="surfaceClass"
    :id="menuId"
    role="menu"
    :aria-label="label"
  >
    <template v-for="(item, index) in rows" :key="item.key">
    <div v-if="item.group && item.group !== rows[index - 1]?.group" class="qk-menu__group-label" role="presentation">{{ item.group }}</div>
    <button
      :ref="element => { buttons[index] = element as HTMLButtonElement; }"
      type="button"
      :id="`${menuId}-${index}`"
      class="qk-menu__item qk-command-list__item"
      :role="item.checked === undefined ? 'menuitem' : 'menuitemradio'"
      :aria-checked="item.checked"
      :data-state="item.checked ? 'checked' : undefined"
      :data-disabled="item.disabled ? '' : undefined"
      :data-highlighted="focusOwner && !item.disabled && index === activeIndex ? '' : undefined"
      :data-virtual-focus="focusOwner ? '' : undefined"
      :aria-label="commandListName(item)"
      :aria-haspopup="item.children ? 'menu' : undefined"
      :aria-expanded="item.children ? branch?.key === item.key : undefined"
      :aria-describedby="item.description ? `${descriptionId}-${index}` : undefined"
      :disabled="item.disabled"
      :tabindex="!focusOwner && index === activeIndex ? 0 : -1"
      :data-command-key="item.key"
      :data-separator-before="item.separatorBefore ? 'true' : undefined"
      @focus="activeIndex = index"
      @pointermove="focusOwner && !item.disabled && (activeIndex = index)"
      @pointerdown.prevent
      @keydown="move($event, index)"
      @click="activate(index)"
    >
      <span class="qk-menu__indicator" aria-hidden="true">
        <span v-if="item.key === commandListBackKey" class="qk-menu__disclosure"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3.5 4.5 4.5L6 12.5" /></svg></span>
        <slot v-else name="leading" :item="item" :index="index">
          {{ item.checked === true ? "✓" : "" }}
        </slot>
      </span>
      <span class="qk-menu__label">
        {{ item.label }}
      </span>
      <span v-if="item.description" :id="`${descriptionId}-${index}`" :data-disabled="item.disabled || undefined" class="qk-command-list__description">{{ item.description }}</span>
      <span v-if="item.children" class="qk-menu__trailing qk-command-list__value" :aria-hidden="item.value ? undefined : 'true'">
        {{ item.value }}<span class="qk-menu__disclosure" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m6 3.5 4.5 4.5L6 12.5" /></svg></span>
      </span>
      <span
        v-else-if="$slots.trailing"
        class="qk-menu__trailing"
        aria-hidden="true"
      >
        <slot name="trailing" :item="item" :index="index" />
      </span>
    </button>
    </template>
    <QuireMenu v-if="menu" open :key="menu.key" :items="commandListMenu(menu)" :aria-label="menu.accessibleLabel ?? menu.label" :anchor-point="branch!.anchor!.point"
      :placement="branch!.anchor!.placement" width="auto" :min-width="160" @select="choose" @update:open="$event || (branch = undefined)" @keydown="leave" />
  </div>
</template>
