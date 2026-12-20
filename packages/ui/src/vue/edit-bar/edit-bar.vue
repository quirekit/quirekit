<script setup lang="ts">
import { computed, watch } from "vue";
import QuireToolbar from "../toolbar/toolbar.vue";
import { editBarModel } from "../../components/edit-bar/model";
import { useQuireKitMessages } from "../locale-provider/context";
import type { QuireKitEditBarKeyboardRequest } from "../../components/edit-bar/types";
import type { QuireKitToolbarExecuteEvent, QuireKitToolbarOpenChangeEvent } from "../../components/toolbar/types";
import type { QuireKitEditBarProps as Props } from "./types";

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
const model = computed(() => editBarModel({ entries, panel: panel.value, keyboard, text: text.value, more, portalTarget },
  next => { panel.value = next; }, request => emit("keyboardRequest", request), event => emit("execute", event)));
const active = computed(() => model.value.active);
const portal = computed(() => portalTarget === undefined ? {} : { overflowPortalTarget: portalTarget });

// Tapping the text brings the system keyboard back; a panel never shares its place.
watch(() => keyboard, shown => { if (shown) panel.value = null; });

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
      <QuireToolbar :label="label" mode="mobile" popup-presentation="bottom" variant="plain" overflow="visible" :items="model.items"
        v-bind="portal" @execute="model.barExecute" />
    </div>
    <div v-if="active !== undefined" class="qk-edit-bar__panel" data-qk-edit-bar-panel>
      <QuireToolbar :key="active.value" :label="active.label" mode="mobile" popup-presentation="bottom" variant="plain" align="start" overflow="visible"
        :rows="active.panel ?? []" :renderers="renderers" :context="context" v-bind="portal"
        @execute="panelExecute" @open-change="panelOpenChange" />
    </div>
  </div>
</template>
