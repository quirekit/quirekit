import { createApp, h, ref } from "vue";
import * as Vue from "@quirekit/ui/vue";
import { quireIconRegistry } from "@quirekit/ui/shared";
import { themes } from "./document";
import { documentActions, entries, sheetActions } from "./entries";

const editor = ref();
const target = ref();
const events = ref([]);
const locked = ref(true);
/** @param value - Accepted command returning focus to its editor. */
function onSelect(value) {
  events.value.push(value);
  editor.value?.focus();
}

createApp(() => h(Vue.QuireIconProvider, { registry: quireIconRegistry }, () => h(Vue.QuireThemeProvider, { theme: themes.light }, () => [
  h("input", { ref: editor, "aria-label": "Editor" }), h("output", events.value.join(",")),
  h(Vue.QuireMenu, { items: entries, onSelect }, { trigger: () => h("button", "Actions") }),
  h("div", { ref: target, "data-local-overlay": "" }),
  target.value && h(Vue.QuireOverlayProvider, { target: target.value }, () =>
    h(Vue.QuireThemeProvider, { overrides: { typography: { body: { fontSize: "15px" } } } }, () =>
      h(Vue.QuireThemeProvider, { surface: false, overrides: { components: { Menu: { itemHeight: "44px" } } } }, () =>
        h(Vue.QuireMenu, { items: entries, onSelect }, { trigger: () => h("button", "Touch menu") })))),
  h(Vue.QuireContextMenu, { label: "Region", items: entries, onSelect }, { trigger: () => "Context" }),
  h(Vue.QuireActionSheet, {
    title: "Document actions", actions: sheetActions, onSelect: value => events.value.push(value)
  }, { trigger: () => h(Vue.QuireButton, { variant: "outline" }, () => "Share") }),
  h(Vue.QuireDrawerRoot, { onCloseRequest: request => { if (locked.value) request.preventDefault(); } }, () => [
    h(Vue.QuireDrawerTrigger, {}, () => "Inspect"),
    h(Vue.QuireDrawerContent, { title: "Properties" }, () => h("button", { onClick: () => { locked.value = false; } }, "Unlock"))
  ]),
  h(Vue.QuireActionMenu, {
    title: "文档命令", actions: documentActions, searchable: true,
    onCancel: event => events.value.push(event.reason), onAction: event => events.value.push(event.value)
  }, { trigger: () => h("button", "Directory") }),
  h(Vue.QuireColorPicker, { label: "Fill color", defaultValue: "#ffad00", showAlpha: false }),
  h(Vue.QuireColorPickerRoot, { defaultValue: "#ffad00" }, () => h(Vue.QuireColorEditor, { showBack: true, showAlpha: false }, { headerActions: () => h(Vue.QuireButton, { variant: "text" }, () => "Apply") }))
]))).mount("#vue");
