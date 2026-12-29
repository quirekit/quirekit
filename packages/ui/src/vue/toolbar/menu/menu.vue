<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useSlots, watch } from "vue";
import { toolbarMenuEvent, toolbarMenuRows } from "../../../components/toolbar/more/rows";
import type { ToolbarMenuRoute } from "../../../components/toolbar/more/types";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent } from "../../../components/toolbar/types";
import type { QuireKitToolbarRendererScope, QuireKitToolbarRenderers } from "../items/types";
import QuireMenu from "../../menu/menu.vue";
import QuirePopoverAnchor from "../../popover/anchor.vue";
import QuirePopoverRoot from "../../popover/root.vue";
import ControlPanel from "./panel.vue";
defineOptions({ inheritAttrs: false });

/** A menu whose rows are toolbar controls. A control with a panel opens it here, below the menu's trigger. */
const props = withDefaults(defineProps<{
  /** Accessible name of the menu. */
  label: string;
  /** Controls in display order. */
  items: readonly QuireKitToolbarEntry[];
  /** Ancestry of the controls. */
  path?: readonly string[];
  /** Whether the menu is open. */
  open: boolean;
  /** Whether a choice leaves the menu open. */
  keepOpen?: boolean;
  /** Host context delivered unchanged. */
  context?: unknown;
  /** Named application renderers. */
  renderers: QuireKitToolbarRenderers;
}>(), { path: () => [], keepOpen: false });
defineSlots<{
  /** The button that opens the menu. */
  trigger: () => unknown;
  /** Custom control fallback. */
  item?: (scope: QuireKitToolbarRendererScope) => unknown;
  /** Custom popup fallback. */
  content?: (scope: QuireKitToolbarRendererScope) => unknown;
}>();
const emit = defineEmits<{
  /** Requested menu visibility. */
  "update:open": [open: boolean];
  /** The menu or a panel opened from it became visible, or both are closed. */
  activeChange: [active: boolean];
  /** Accepted command request, identical to the control's own. */
  execute: [event: QuireKitToolbarExecuteEvent];
  /** Popup state request of a control opened from the menu. */
  openChange: [event: QuireKitToolbarOpenChangeEvent];
}>();
const slots = useSlots();
const anchor = shallowRef<HTMLElement | null>(null);
const rows = computed(() => toolbarMenuRows(props.items, { path: props.path, keepOpen: props.keepOpen, hasContent: !!slots.content }));
// The key outlives the panel so that closing keeps its exit transition. Opening the menu again removes it,
// because the next panel shares its element id and outside-click detection must not find the old one.
const key = ref<string>();
const panelOpen = ref(false);
const panel = computed<ToolbarMenuRoute | undefined>(() => key.value === undefined ? undefined : rows.value.routes.get(key.value));
watch(panel, route => { if (!route) panelOpen.value = false; });
watch(() => props.open || panelOpen.value, active => emit("activeChange", active));

let chosen: string | undefined;
// A closing menu dismisses every layer above it, so the panel opens once the menu has left the stack.
watch(() => props.open, async open => {
  if (open) { chosen = undefined; key.value = undefined; return; }
  await nextTick();
  anchor.value?.ownerDocument.defaultView?.requestAnimationFrame(() => {
    if (chosen === undefined || props.open) return;
    key.value = chosen;
    chosen = undefined;
    panelOpen.value = true;
  });
}, { flush: "post" });

/** @param value - Row chosen by pointer or keyboard. */
function select(value: string): void {
  const route = rows.value.routes.get(value);
  if (!route) return;
  if (route.panel) chosen = value;
  else emit("execute", toolbarMenuEvent(route));
}
/**
 * The anchor clones its child, whose template ref would be cleared by the next render of the panel.
 * @param element - Mounted wrapper, or null while the clone is replaced.
 */
function keepAnchor(element: unknown): void { if (element) anchor.value = element as HTMLElement; }
/** @returns The button that keyboard users return to. */
function trigger(): HTMLElement | null { return anchor.value?.querySelector<HTMLElement>("button") ?? null; }
</script>
<template>
  <QuirePopoverRoot :open="panelOpen" :restore-focus="panel?.item.overlayProps?.restoreFocus ?? true" :final-focus-el="trigger" @update:open="panelOpen = $event">
    <QuirePopoverAnchor>
      <div :ref="keepAnchor" class="qk-toolbar__menu">
        <QuireMenu class="qk-toolbar__menu-panel" :min-width="200" :max-width="280" v-bind="$attrs" :open="open" :aria-label="label" :items="rows.items" @update:open="emit('update:open', $event === true)" @select="select">
          <template #trigger><slot name="trigger" /></template>
        </QuireMenu>
      </div>
    </QuirePopoverAnchor>
    <ControlPanel v-if="panel" :key="key!" :item="panel.item" :path="panel.path" :open="panelOpen" :context="context" :renderers="renderers"
      @close="panelOpen = false" @execute="emit('execute', $event)" @open-change="emit('openChange', $event)">
      <template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope" /></template>
      <template v-if="$slots.content" #content="scope"><slot name="content" v-bind="scope" /></template>
    </ControlPanel>
  </QuirePopoverRoot>
</template>
