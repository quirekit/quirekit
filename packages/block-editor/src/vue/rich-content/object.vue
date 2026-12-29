<script setup lang="ts">
import { onBeforeUnmount, shallowRef } from "vue";
import type { RichContentEntry } from "../../rich-content/types";
import ContentView from "./view.vue";
import ColumnsControls from "./columns-controls.vue";
import WebView from "../web-card/view.vue";
import AttachmentView from "../attachments/view.vue";

const props = defineProps<{
  /** Retained surface for a single document node. */ entry: RichContentEntry;
  /** Current editing permission. */ editable: boolean;
}>();
const node = shallowRef(props.entry.surface.snapshot());
onBeforeUnmount(props.entry.subscribe(() => { node.value = props.entry.surface.snapshot(); }));
</script>
<template>
    <ColumnsControls v-if="node.type.name==='blockColumns'" :surface="entry.surface" :node="node" :editable="editable" />
    <WebView v-else-if="node.type.name==='webCard'" :surface="entry.surface" :node="node" :editable="editable" />
    <AttachmentView v-else-if="node.type.name==='inlineAttachment'||node.type.name==='blockAsset'&&node.attrs.kind==='attachment'" :surface="entry.surface" :node="node" :editable="editable" />
    <ContentView v-else :surface="entry.surface" :node="node" :editable="editable" />
</template>
