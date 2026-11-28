<script setup lang="ts">
import { computed, watch } from "vue";
import QuireToolbar from "../toolbar/toolbar.vue";
import { quireKitEditorIconData } from "../../components/icon/catalog";
import { useQuireKitMessages } from "../locale-provider/context";
import type { QuireKitEditBarEntry, QuireKitEditBarKeyboardRequest } from "../../components/edit-bar/types";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent } from "../../components/toolbar/types";
import type { QuireKitMenuEntry } from "../../components/menu/types";
import type { QuireKitEditBarProps as Props } from "./types";

// Reserved identities of the bar's own controls; host entries use their own values.
const keyboardValue = "qk-edit-bar-keyboard";
const moreValue = "qk-edit-bar-more";

const { label, entries, more, keyboard = false, renderers = {}, context, portalTarget } = defineProps<Props>();
/** Entry whose panel currently replaces the keyboard, or null. */
const panel = defineModel<string | null>("panel", { default: null });
const emit = defineEmits<{
  /** Command intent; panel paths start with their entry, More paths with the menu leaf. */
  execute: [event: QuireKitToolbarExecuteEvent];
  /** Popup transition inside a panel, with its entry prepended to the path. */
  openChange: [event: QuireKitToolbarOpenChangeEvent];
  /** The host shows or hides the soft keyboard through its own input. */
  keyboardRequest: [request: QuireKitEditBarKeyboardRequest];
}>();
const text = useQuireKitMessages("editBar");
const visible = computed(() => entries.filter(entry => !entry.hidden));
const overflow = computed(() => visible.value.filter(entry => entry.placement === "more"));
const active = computed(() => visible.value.find(entry => entry.value === panel.value && entry.panel !== undefined));
const portal = computed(() => portalTarget === undefined ? {} : { overflowPortalTarget: portalTarget });

// Tapping the text brings the system keyboard back; a panel never shares its place.
watch(() => keyboard, shown => { if (shown) panel.value = null; });

const items = computed((): readonly QuireKitToolbarEntry[] => [
  { value: keyboardValue, label: keyboard ? text.value.hideKeyboard : text.value.keyboard, iconData: quireKitEditorIconData.keyboard },
  ...visible.value.filter(entry => entry.placement !== "more").map(entry => barEntry(entry)),
  ...(moreItems.value.length > 0 ? [{
    value: moreValue, label: text.value.more, kind: "menu" as const, trigger: "disclosure" as const, indicator: false,
    iconData: quireKitEditorIconData.moreHorizontal, items: moreItems.value, overlayProps: portalTarget === undefined ? {} : { portalTarget }
  }] : [])
]);

// More lists overflow entries first, then the host's low-frequency tasks.
const moreItems = computed((): readonly QuireKitMenuEntry[] => [
  ...overflow.value.map(entry => ({ value: entry.value, label: entry.label, ...(entry.icon === undefined ? {} : { icon: entry.icon }),
    ...(entry.disabled === undefined ? {} : { disabled: entry.disabled }) })),
  ...(overflow.value.length > 0 && more !== undefined && more.length > 0 ? [{ value: "qk-edit-bar-more-separator", label: "", kind: "separator" as const }] : []),
  ...(more ?? [])
]);

/**
 * Projects one host entry onto the bar.
 *
 * @param entry - Host entry in its fixed position.
 * @returns A disclosure for a panel entry, otherwise an immediate action.
 */
function barEntry(entry: QuireKitEditBarEntry): QuireKitToolbarEntry {
  return {
    value: entry.value, label: entry.label,
    ...(entry.icon === undefined ? {} : { icon: entry.icon }),
    ...(entry.text === undefined ? {} : { text: entry.text }),
    ...(entry.disabled === undefined ? {} : { disabled: entry.disabled }),
    ...(entry.panel === undefined ? {} : { kind: "disclosure" as const, popup: false as const, expanded: active.value?.value === entry.value })
  };
}

/** @param event - Activation on the bar itself. */
function barExecute(event: QuireKitToolbarExecuteEvent): void {
  const value = event.path[0];
  if (value === keyboardValue) {
    if (active.value !== undefined) { panel.value = null; emit("keyboardRequest", "show"); }
    else emit("keyboardRequest", keyboard ? "hide" : "show");
    return;
  }
  const chosen = value === moreValue ? overflow.value.find(candidate => candidate.value === event.value) : undefined;
  if (value === moreValue && chosen === undefined) { emit("execute", { ...event, path: event.path.slice(1) }); return; }
  const entry = chosen ?? visible.value.find(candidate => candidate.value === value);
  if (entry?.panel === undefined) { emit("execute", { ...event, path: [entry?.value ?? value ?? ""] }); return; }
  // The same entry closes its panel and returns to typing; another entry takes the keyboard's place.
  if (active.value?.value === entry.value) { panel.value = null; emit("keyboardRequest", "show"); }
  else { panel.value = entry.value; emit("keyboardRequest", "hide"); }
}

/** @param event - Intent from a panel row, reported under its entry. */
function panelExecute(event: QuireKitToolbarExecuteEvent): void {
  if (active.value !== undefined) emit("execute", { ...event, path: [active.value.value, ...event.path] });
}

/** @param event - Popup transition from a panel row, reported under its entry. */
function panelOpenChange(event: QuireKitToolbarOpenChangeEvent): void {
  if (active.value !== undefined) emit("openChange", { ...event, path: [active.value.value, ...event.path] });
}
</script>

<template>
  <div class="qk-edit-bar" :data-panel="active === undefined ? 'closed' : 'open'">
    <div class="qk-edit-bar__bar">
      <QuireToolbar :label="label" mode="mobile" popup-presentation="bottom" variant="plain" overflow="visible" :items="items"
        v-bind="portal" @execute="barExecute" />
    </div>
    <div v-if="active !== undefined" class="qk-edit-bar__panel" data-qk-edit-bar-panel>
      <QuireToolbar :key="active.value" :label="active.label" mode="mobile" popup-presentation="bottom" variant="plain" align="start"
        :rows="active.panel ?? []" :renderers="renderers" :context="context" v-bind="portal"
        @execute="panelExecute" @open-change="panelOpenChange" />
    </div>
  </div>
</template>
