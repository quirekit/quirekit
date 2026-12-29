<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { onBeforeUnmount, onMounted, shallowRef, ref, watch } from "vue";
import type { Editor, QuireJSONContent } from "@quirekit/core";
import { bindRichContentViews } from "../../rich-content/views";
import { registerRichContentHost } from "../../rich-content/tasks";
import type { RichContentEntry, RichContentRequest } from "../../rich-content/types";
import RichObject from "./object.vue";
import { restoreBlockEditorFocus } from "../../ui/focus";
import { trackBlockObjectSelection } from "../../rich-content/selection";
import ColumnsForm from "./columns-form.vue";
import TemplateForm from "./template-form.vue";
import WebForm from "./web-form.vue";
import ResourceForm from "./resource-form.vue";

const { t } = useBlockLocale();
const props=defineProps<{/** Canonical owner. */ editor:Editor; /** Live permission. */ editable:boolean}>();
const entries=shallowRef<readonly RichContentEntry[]>([]), request=shallowRef<RichContentRequest|null>(null), error=ref("");
let releaseSelection: (()=>void)|undefined;
onMounted(()=>{releaseSelection=trackBlockObjectSelection(props.editor);});
const releaseRenderer = bindRichContentViews(props.editor, views => { entries.value = views; });
const releaseTask=registerRichContentHost(props.editor, source=>{request.value=source;error.value="";});
/** Cancels without leaving a node or moving the insertion target. */
function close():void { request.value=null;error.value="";restoreBlockEditorFocus(props.editor); }
/** @param content - Prepared canonical content. */
function save(content:readonly QuireJSONContent[]):void {
  if (!request.value || !props.editor.commands.applyBlockRichContent(request.value,content)) {error.value="文档或权限已变化，请关闭后重新打开";return;}
  props.editor.commands.closeHistory();close();
}
watch(()=>props.editable,value=>{if(!value)request.value=null;});
onBeforeUnmount(()=>{releaseSelection?.();releaseRenderer();releaseTask();});
</script>
<template>
  <Teleport v-for="entry in entries" :key="entry.key" :to="entry.surface.portal">
    <RichObject :entry="entry" :editable="editable" />
  </Teleport>
  <template v-if="request">
    <ColumnsForm v-if="request.kind==='columns'" :editor="editor" :request="request" :error="t(error)" @save="save" @close="close" />
    <TemplateForm v-else-if="request.kind==='template'" :editor="editor" :request="request" :error="t(error)" @save="save" @close="close" />
    <WebForm v-else-if="request.kind==='webCard'||request.kind==='embed'" :editor="editor" :request="request" :error="t(error)" @save="save" @close="close" />
    <ResourceForm v-else :editor="editor" :request="request" :error="t(error)" @save="save" @close="close" />
  </template>
</template>
