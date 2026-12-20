<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref, shallowRef } from "vue";
import type { Editor } from "@quirekit/core";
import type { QuireKitMenuEntry } from "@quirekit/ui";
import { QuireButton, QuireDialogContent, QuireDialogRoot } from "@quirekit/ui/vue";
import { EditorUIFileMenu } from "@quirekit/editor-ui/vue/workspace";
import { exportBlockBackup, importBlockBackup, importBlockText } from "../../ui/files/document";
import { readBlockListFeature } from "../../lists/feature";
import { readBlockTableFeature } from "../../table/feature";

const { t } = useBlockLocale();

const props = defineProps<{ editor: Editor; title: string; editable: boolean }>();
const emit = defineEmits<{ title: [title: string]; feedback: [message: string] }>();
const input = ref<HTMLInputElement>();
const busy = ref(false);
const pending = shallowRef<{ file: File; doc: Editor["state"]["doc"]; title: string }>();
const files = computed<readonly QuireKitMenuEntry[]>(() => [
  { value: "imports", label: t("导入"), kind: "submenu", icon: "fileInput", children: [
    { value: "import-json", label: t("JSON 完整备份") + "…", fileKind: "code", suffix: ".json",
      description: t("替换正文和标题，可撤销正文"), disabled: !props.editable || busy.value },
    { value: "import-txt", label: t("纯文本") + "…", fileKind: "text", suffix: ".txt",
      description: t("替换正文，可撤销"), disabled: !props.editable || busy.value }
  ] },
  { value: "exports", label: t("导出"), kind: "submenu", icon: "fileOutput", children: [
    { value: "json", label: t("JSON 完整备份"), fileKind: "code", suffix: ".json" },
    { value: "html", label: t("静态网页"), fileKind: "web", suffix: ".html" },
    { value: "txt", label: t("纯文本"), fileKind: "text", suffix: ".txt", description: t("不含格式和图形") }
  ] }
]);
/** @param value - Explicit import or export action. */
function execute(value: string): void {
  if (value === "import-json" || value === "import-txt") {
    if (!input.value || !props.editable || busy.value) return;
    input.value.accept = value === "import-json" ? ".json" : ".txt";
    input.value.click();
    return;
  }
  if (value !== "json" && value !== "html" && value !== "txt") return;
  const filename = (props.title || t("未命名文档")).replace(/[\\/:*?"<>|]/g, "_");
  const html = value === "html" ? readBlockListFeature(props.editor)?.exportHTML(props.editor) ?? props.editor.getHTML() : "";
  const content = value === "json" ? exportBlockBackup(props.editor, props.title) : value === "html"
    ? `<!doctype html><meta charset="utf-8"><title>${escapeHtml(props.title)}</title><style>body{max-width:900px;margin:40px auto;padding:20px;font:16px/1.7 system-ui}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:8px}pre{white-space:pre-wrap}</style><h1>${escapeHtml(props.title)}</h1>${readBlockTableFeature(props.editor)?.exportHTML?.(props.editor, html) ?? html}`
    : props.editor.getText();
  const mime = value === "json" ? "application/json" : value === "html" ? "text/html" : "text/plain";
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
  const link = document.createElement("a"); link.href = url; link.download = `${filename}.${value}`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  emit("feedback", value === "json" ? "已导出完整 JSON 备份" : value === "html" ? "已导出静态 HTML，交互对象请保留 JSON 备份" : "已导出纯文本，格式和图形不包含在内");
}
/** @param value - Plain host title. @returns Safe HTML text. */
function escapeHtml(value: string): string { return value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!); }
/** @param event User-selected backup or plain text. */
function importFile(event: Event): void {
  const control = event.target as HTMLInputElement;
  const file = control.files?.[0];
  control.value = "";
  if (!file || busy.value || !props.editable) return;
  if (!file.name.toLowerCase().endsWith(control.accept)) {
    emit("feedback", t(control.accept === ".json" ? "请选择 JSON 备份" : "请选择 TXT 文本"));
    return;
  }
  if (file.size > 8 * 1024 * 1024) { emit("feedback", "请选择小于 8 MB 的文档"); return; }
  pending.value = { file, doc: props.editor.state.doc, title: props.title };
  if (props.editor.isEmpty && !props.title) void replaceContent();
}

/** Apply one confirmed file only to the document that was visible at selection. */
async function replaceContent(): Promise<void> {
  if (!pending.value) return;
  const { file, doc, title } = pending.value;
  pending.value = undefined;
  busy.value = true;
  try {
    const text = await file.text();
    if (!props.editable || props.editor.isDestroyed || !props.editor.isEditable || props.editor.state.doc !== doc || props.title !== title) throw new Error("读取期间文档已变化，请重新导入");
    if (/\.json$/i.test(file.name)) { const title = importBlockBackup(props.editor, text); if (title !== undefined) emit("title", title); }
    else if (!importBlockText(props.editor, text)) throw new Error("无法导入文本");
    emit("feedback", "已导入，可撤销恢复原正文");
  } catch (error) { emit("feedback", error instanceof Error ? error.message : "导入失败，原文档已保留"); }
  finally { busy.value = false; }
}
</script>
<template>
  <EditorUIFileMenu :label="t('文件')" :back-label="t('返回文件菜单')" :items="files" @select="execute" />
  <QuireDialogRoot v-if="pending" open @update:open="!$event && (pending = undefined)">
    <QuireDialogContent size="small" :title="t('替换当前正文？')">
      <p>{{ t("将使用「{name}」替换当前正文。可以撤销正文替换。", { name: pending.file.name }) }}</p>
      <p v-if="/\.json$/i.test(pending.file.name)">{{ t("备份中的标题也会替换当前标题。") }}</p>
      <template #footer>
        <QuireButton variant="text" @click="pending = undefined">{{ t("取消") }}</QuireButton>
        <QuireButton variant="solid" color="primary" :disabled="!editable" @click="replaceContent">{{ t("替换正文") }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
  <input ref="input" hidden type="file" @change="importFile" />
</template>
