<script setup lang="ts">
import { computed, getCurrentInstance, provide, ref, shallowRef, useId } from "vue";
import QuireTaskPanel from "../../task-panel/root.vue";
import QuireButton from "../../button/button.vue";
import QuireIcon from "../../icon/icon.vue";
import QuireToolbar from "../toolbar.vue";
import QuireToolbarDisclosure from "../toolbar-disclosure.vue";
import QuireToolbarSelector from "../toolbar-selector.vue";
import { useQuireKitMessages } from "../../locale-provider/context";
import type { QuireKitToolbarExecuteEvent } from "../../../components/toolbar/types";
import type { QuireKitToolbarRendererScope, QuireKitToolbarRenderers } from "./types";
import { toolbarSheetClosesOn, toolbarSheetDismissal, toolbarSheetEntries } from "../../../components/toolbar/items/sheet-entries";
import { toolbarSheetFooterKey } from "./sheet-context";

// Touch presentation of a menu or popup entry: the same trigger opens a bottom
// sheet, as the overflow panel does, instead of a small anchored surface.
const props = defineProps<{
  /** Live entry state; its item, expanded state and popup bridge. */
  scope: QuireKitToolbarRendererScope;
  /** Named application popup bodies. */
  renderers: QuireKitToolbarRenderers;
  /** Shared trigger attributes: name, availability, tooltip and description. */
  common: Record<string, unknown>;
  /** Accessible name of the split disclosure; its primary button remains on the toolbar. */
  splitLabel?: string;
  /** Visible trigger text, when the entry shows one. */
  text: Record<string, unknown>;
}>();
defineSlots<{
  /** Application popup fallback when no registered body is provided. */
  content?: (scope: QuireKitToolbarRendererScope) => unknown;
}>();
const emit = defineEmits<{
  /** Requested sheet state; the entry adapter owns it. */
  "update:expanded": [expanded: boolean];
  /** One chosen menu row. */
  select: [value: string, nativeEvent: Event | undefined];
}>();
const cancelText = useQuireKitMessages("actionSheet");
const toolbarText = useQuireKitMessages("toolbar");
const footer = shallowRef<HTMLElement | null>(null);
const drafts = ref(0);
provide(toolbarSheetFooterKey, { footer, draft: () => { drafts.value++; return () => { drafts.value--; }; } });
const dismissLabel = computed(() => drafts.value > 0 || toolbarSheetDismissal(props.scope.item) === "cancel" ? cancelText.value.cancel : toolbarText.value.done);
// The trigger sits inside a Tooltip fragment, so the sheet finds the real button by a marker in its own document.
const marker = useId();
const instance = getCurrentInstance();
/** @returns Native trigger button that owns the sheet's viewport and focus return. */
function trigger(): HTMLElement | null {
  const owner = (instance?.vnode.el as Node | null | undefined)?.ownerDocument;
  return owner?.querySelector<HTMLElement>(`[data-qk-toolbar-sheet="${marker}"]`) ?? null;
}
const item = computed(() => props.scope.item);
const hasIcon = computed(() => !!(item.value.icon || item.value.iconData));
const rows = computed(() => item.value.items === undefined ? undefined : toolbarSheetEntries(item.value.items));
const disclosure = computed(() => item.value.kind === "disclosure" || item.value.kind === "menu" && item.value.trigger === "disclosure");

/** @param event - Choice from the sheet's rows; checkable rows keep the sheet open. */
function choose(event: QuireKitToolbarExecuteEvent): void {
  emit("select", event.value, event.nativeEvent);
  if (toolbarSheetClosesOn(item.value.items ?? [], event.value)) emit("update:expanded", false);
}
</script>

<template>
  <QuireTaskPanel :open="scope.expanded" :title="splitLabel ?? item.label" presentation="bottom" max-height="72dvh" :anchor-el="trigger"
    :portal-target="item.overlayProps?.portalTarget ?? 'body'" :restore-focus="item.overlayProps?.restoreFocus ?? true"
    @update:open="emit('update:expanded', $event)">
    <template #trigger="task">
      <QuireToolbarDisclosure v-if="splitLabel" class="qk-toolbar__split-disclosure" :data-qk-toolbar-sheet="marker"
        :label="splitLabel" :tooltip="item.disclosureTooltip ?? item.tooltip ?? splitLabel"
        :disabled="scope.disabled || !!item.disclosureDisabled" :toggle-on-click="false" popup="dialog" :expanded="task.open">
        <QuireIcon name="chevronDown" />
      </QuireToolbarDisclosure>
      <QuireToolbarDisclosure v-else-if="disclosure" v-bind="{ ...common, ...text }" :label="item.label" :data-qk-toolbar-sheet="marker" :toggle-on-click="false" popup="dialog"
        :indicator="item.indicator ?? item.kind === 'menu'" :expanded="task.open">
        <template v-if="hasIcon" #default><QuireIcon :name="item.icon" :data="item.iconData" :accent-color="item.iconAccentColor" :empty="item.iconEmpty" /></template>
      </QuireToolbarDisclosure>
      <QuireToolbarSelector v-else v-bind="common" :label="item.label" :data-qk-toolbar-sheet="marker" :toggle-on-click="false" popup="dialog" :text="item.text ?? item.label" :expanded="task.open">
        <template v-if="hasIcon" #default><QuireIcon :name="item.icon" :data="item.iconData" :accent-color="item.iconAccentColor" :empty="item.iconEmpty" /></template>
      </QuireToolbarSelector>
    </template>
    <QuireToolbar v-if="rows !== undefined" :label="item.label" :items="rows" mode="mobile" orientation="vertical" overflow="visible" align="start"
      class="qk-toolbar--overflow-sheet" @execute="choose" />
    <template v-else-if="scope.expanded">
      <component v-if="item.contentRenderer && renderers[item.contentRenderer]" :is="renderers[item.contentRenderer]" :scope="scope" />
      <slot v-else name="content" v-bind="scope" />
    </template>
    <template #footer>
      <div class="qk-toolbar__sheet-footer">
        <QuireButton variant="soft" @click="emit('update:expanded', false)">{{ dismissLabel }}</QuireButton>
        <div ref="footer" class="qk-toolbar__sheet-actions" />
      </div>
    </template>
  </QuireTaskPanel>
</template>
