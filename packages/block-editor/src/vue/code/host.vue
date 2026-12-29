<script setup lang="ts">
import { onBeforeUnmount, shallowRef } from "vue";
import type { Editor } from "@quirekit/core";
import { bindBlockCodeViews } from "../../code/views";
import type { BlockCodeEntry } from "../../code/types";
import BlockCodeHeader from "./header.vue";
const props = defineProps<{ /** Document owner. */ editor: Editor; /** Narrow workspace. */ compact: boolean }>();
const entries = shallowRef<readonly BlockCodeEntry[]>([]);
onBeforeUnmount(bindBlockCodeViews(props.editor, next => { entries.value = next; }));
</script>
<template>
  <Teleport v-for="entry in entries" :key="entry.key" :to="entry.surface.header">
    <BlockCodeHeader :entry="entry" :compact="compact" />
  </Teleport>
</template>
