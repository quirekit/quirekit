<script setup lang="ts">
import { computed } from "vue";
import { QuireCommandList, type QuireKitCommandListItem } from "@quirekit/ui/vue";
import { editorLineSpacingMultiples } from "../../formatting/line-spacing";

const props = defineProps<{
  /** Accessible menu name. */ label: string;
  /** Current multiple; any other value, including mixed or non-multiple spacing, checks nothing. */ value?: number | null;
  /** Text of the trailing item that opens the full paragraph settings. */ moreLabel: string;
  /** Readable shortcut hints keyed by item key. */ shortcuts?: Readonly<Record<string, string | undefined>>;
}>();
const emit = defineEmits<{ /** Chosen multiple as text, or `more`. */ select: [key: string] }>();
const items = computed<readonly QuireKitCommandListItem[]>(() => [
  ...editorLineSpacingMultiples.map(multiple => ({ checked: props.value === multiple, key: String(multiple), label: String(multiple) })),
  { key: "more", label: props.moreLabel, separatorBefore: true }
]);
</script>

<template>
  <QuireCommandList :label="label" :items="items" @select="emit('select', $event)">
    <template #trailing="{ item }">{{ shortcuts?.[item.key] }}</template>
  </QuireCommandList>
</template>
