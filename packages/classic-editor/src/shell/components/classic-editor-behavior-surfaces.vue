<script setup lang="ts">
import {
  computed,
  nextTick,
  ref,
  toRef,
  watch
} from "vue";
import type {
  ClassicEditorContextMenuTrigger,
  ClassicEditorRenderContext
} from "@classic/types";
import { bindClassicContextMenu } from "../context/trigger";
import { QuireMenu, QuireMenuItems } from "@quirekit/ui/vue";
import SvgIcon from "./svg-icon.vue";
import { useClassicEditorShellContributions } from "../composables/use/shell-contributions";
import type { ClassicEditorShellModel } from "../types";
import {
  createClassicEditorBehaviorSurfaceOptions,
  filterClassicEditorContextMenuRoles,
  type ClassicEditorContextSurfaceItemContribution
} from "./behavior-surface-options";
import {
  executeClassicEditorContributionAction,
  resolveClassicEditorContributionActionState,
  resolveClassicEditorContributionBehavior
} from "../contribution/utils";
import ClassicEditorSelectionPopup from "./selection-popup/selection-popup.vue";
import BlockRail from "./block-interaction/block-rail.vue";

/** Inputs required by extension-owned action surfaces. */
interface ClassicEditorBehaviorSurfacesProps {
  /** Reactive private shell model. */
  readonly model: ClassicEditorShellModel;
  /** Product root that receives editor pointer events. */
  readonly root: HTMLElement | undefined;
}

const props = defineProps<ClassicEditorBehaviorSurfacesProps>();
const root = toRef(props, "root");
const model = toRef(props, "model");
const { select, text } = useClassicEditorShellContributions(model);
const contextTrigger = ref<ClassicEditorContextMenuTrigger | null>(null);
// Read as values, so a replaced context alone does not rerender the closed menu.
const locale = computed(() => props.model.context?.locale);
const menuContentProps = computed(() => ({ lang: locale.value }));
const contextItems = computed(() => resolveItems(
  select("context-menu-item"),
  contextTrigger.value
));
const contextOptions = computed(() => createClassicEditorBehaviorSurfaceOptions(
  contextItems.value,
  contextTrigger.value,
  props.model.context,
  text
));
const contextAnchorProps = computed(() => contextTrigger.value === null
  ? {}
  : {
      anchorPoint: {
        x: contextTrigger.value.clientX,
        y: contextTrigger.value.clientY
      }
    });

// All hosts resolve the pointer hit and preserve the selected range before
// asking installed features which actions apply.
watch(root, (current, _previous, cleanup) => {
  if (!current) return;
  cleanup(bindClassicContextMenu(current, () => props.model.context?.editor,
    (x, y) => props.model.containsPagePoint?.(x, y) ?? false, trigger => {
      if (!resolveItems(select("context-menu-item"), trigger).length) return false;
      contextTrigger.value = trigger;
      return true;
    }, () => { contextTrigger.value = null; }));
}, { immediate: true });

/**
 * Resolves applicable and installed items for one normalized trigger.
 *
 * @param contributions - Contributions already filtered by registry profile.
 * @param trigger - Current surface trigger.
 * @returns Applicable items in registry order after role competition.
 */
function resolveItems<
  Item extends ClassicEditorContextSurfaceItemContribution
>(
  contributions: readonly Item[],
  trigger: ClassicEditorContextMenuTrigger | null
): readonly Item[] {
  const context = props.model.context;
  if (context === undefined || trigger === null) return [];
  return filterClassicEditorContextMenuRoles(contributions.filter((item) => {
    if (item.whenTrigger?.(trigger, context) === false) return false;
    const payload = item.payload?.(trigger, context);
    if ("action" in item) {
      return resolveClassicEditorContributionActionState(
        item,
        context,
        payload,
        "context-menu",
        trigger
      ).available;
    }
    return (() => {
      const behavior = resolveClassicEditorContributionBehavior(item);
      return behavior !== undefined && context.instance.isContributionAvailable(
        behavior,
        payload
      );
    })();
  }));
}

/**
 * Executes one context-menu item through its registered product behavior.
 *
 * @param key - Selected contribution id.
 */
async function executeContext(key: string | number): Promise<void> {
  const trigger = contextTrigger.value;
  const context = props.model.context;
  const item = contextItems.value.find((candidate) => candidate.id === String(key));
  if (context === undefined || trigger === null || item === undefined) return;
  const payload = item.payload?.(trigger, context);
  // Retain the clicked target, then remove the menu layer before an action can
  // register a dialog. Ark otherwise dismisses that dialog with its old parent.
  contextTrigger.value = null;
  await nextTick();
  if (props.model.context?.editor !== context.editor
    || props.model.context.instance !== context.instance) return;
  if ("action" in item) {
    await executeClassicEditorContributionAction(
      item,
      context,
      payload,
      "context-menu",
      trigger
    );
  } else {
    const behavior = resolveClassicEditorContributionBehavior(item);
    await context.instance.executeContribution(
      behavior,
      payload,
      { source: "context-menu", detail: trigger }
    );
  }
  if (item.restoreEditorFocus !== false) await restoreBehaviorSurfaceFocus(context);
}

/**
 * Restores editor focus only after the action surface has applied its close state.
 *
 * @param context - Still-mounted context that executed the selected action.
 */
async function restoreBehaviorSurfaceFocus(
  context: ClassicEditorRenderContext | null
): Promise<void> {
  if (context === null) return;
  await nextTick();
  const latest = props.model.context;
  if (
    latest?.editor === context.editor
    && latest.instance === context.instance
  ) {
    // Closing a floating product surface must only return native input
    // ownership. Dispatching a scroll-only focus transaction can race a shell
    // refresh or backend remount and applies no document/selection value.
    latest.editor.commands.focus(null, { scrollIntoView: false });
  }
}

</script>

<template>
  <QuireMenu :open="contextTrigger !== null && contextOptions.length > 0"
    v-bind="contextAnchorProps" :lang="locale" width="auto" :min-width="200" :max-width="360"
    :portal-target="root?.ownerDocument.body ?? 'body'" @update:open="!$event && (contextTrigger = null)">
    <QuireMenuItems :items="contextOptions" :content-props="menuContentProps" @select="executeContext">
      <template #leading="{ item }"><SvgIcon v-if="contextItems.find(entry => entry.id === item.value)?.icon" :name="contextItems.find(entry => entry.id === item.value)!.icon!" /></template>
    </QuireMenuItems>
  </QuireMenu>
  <ClassicEditorSelectionPopup :model="model" :root="root" />
  <BlockRail :model="model" :root="root" />
</template>
