import { createApp, h, ref } from "vue";
import {
  QuireButton, QuireDialogCloseTrigger, QuireDialogContent, QuireDialogRoot, QuireDialogTrigger,
  QuireIcon, QuireIconButton, QuireIconProvider, QuireSelect, QuireThemeProvider, QuireToolbar,
  QuireToolbarAction, QuireToolbarGroup, QuireToolbarSeparator, QuireToolbarToggle
} from "@quirekit/ui/vue";
import { quireIconRegistry } from "@quirekit/ui/shared";
import { access, alignments, ending, formats, paragraph, themes, title } from "./document";
import "@quirekit/unocss-preset/quirekit.css";
import "./layout.css";

/** @param name - Editor artwork. @returns An icon in the local registry. */
function icon(name) {
  return h(QuireIcon, { name });
}

const dark = ref(false);
const marks = ref({});
const alignment = ref("left");
const level = ref("private");
const open = ref(false);
const saved = ref("");

/** @param event - Native form submission inside the modal. */
function submit(event) {
  event.preventDefault();
  level.value = new FormData(event.currentTarget).get("permission");
  saved.value = access.find(item => item.value === level.value)?.label ?? "";
  open.value = false;
}

/** @returns The Vue reference for the modal task. */
function sharing() {
  return h(QuireDialogRoot, { open: open.value, "onUpdate:open": value => { open.value = value; } }, () => [
    h(QuireDialogTrigger, { asChild: true }, () =>
      h(QuireButton, { color: "primary", variant: "solid" }, { leading: () => icon("share"), default: () => "分享" })),
    h(QuireDialogContent, { as: "form", title: "分享文稿", description: "选择谁可以阅读《海岸手记》。",
      size: "small", height: "auto", onSubmit: submit }, {
      default: () => h(QuireSelect, { label: "阅读权限", items: access, defaultValue: level.value, name: "permission", width: "100%", required: true }),
      footer: () => [
        h(QuireDialogCloseTrigger, { asChild: true }, () => h(QuireButton, null, () => "取消")),
        h(QuireButton, { type: "submit", color: "primary", variant: "solid" }, () => "确认分享")
      ]
    })
  ]);
}

/** @returns The Vue reference for grouped controls and a disabled command. */
function toolbar() {
  return h(QuireToolbar, { label: "文稿格式", variant: "outlined", align: "start" }, () => [
    h(QuireToolbarGroup, { label: "文字" }, () => formats.map(({ name, label, key }) =>
      h(QuireToolbarToggle, { label, modelValue: !!marks.value[name], shortcut: ["Mod", key],
        "onUpdate:modelValue": value => { marks.value[name] = value; } }, () => icon(name)))),
    h(QuireToolbarSeparator),
    h(QuireToolbarAction, { label: "插入链接", disabled: true, disabledReason: "请先选择文字" }, () => icon("link")),
    h(QuireToolbarSeparator),
    h(QuireToolbarGroup, { label: "段落" }, () => alignments.map(({ name, label, value }) =>
      h(QuireToolbarToggle, { label, modelValue: alignment.value === value, onActivate: () => { alignment.value = value; } }, () => icon(name))))
  ]);
}

createApp(() => h(QuireIconProvider, { registry: quireIconRegistry }, () =>
  h(QuireThemeProvider, { theme: dark.value ? themes.dark : themes.light }, () => h("main", [
    h("nav", [icon("fileText"), h("strong", "QuireKit"), h("small", "Vue"),
      h(QuireIconButton, { label: "切换主题", onClick: () => { dark.value = !dark.value; } }, () => icon(dark.value ? "sun" : "moon"))]),
    h("section", [
      h("header", [h("h1", "海岸手记"), h(QuireSelect, {
        label: "可见范围", items: access, width: "118px", name: "access", modelValue: level.value,
        "onUpdate:modelValue": value => { level.value = value; saved.value = ""; }
      }), sharing()]),
      toolbar(),
      h("article", { style: { textAlign: alignment.value } }, [
        h("div", "旅行随笔　/　第一章"), h("h2", title),
        h("p", { style: { fontWeight: marks.value.bold ? 700 : 400, fontStyle: marks.value.italic ? "italic" : "normal",
          textDecoration: marks.value.underline ? "underline" : "none" } }, paragraph),
        h("p", ending)
      ]),
      h("footer", [
        h("span", { role: "status" }, saved.value ? "已分享 · " + saved.value : "文稿预览"),
        h(QuireButton, { disabled: !Object.values(marks.value).some(Boolean) && alignment.value === "left",
          onClick: () => { marks.value = {}; alignment.value = "left"; } }, () => "重置格式")
      ])
    ])
  ])))).mount("#app");
