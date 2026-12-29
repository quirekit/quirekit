<script setup lang="ts">
import { computed } from "vue";
import { QuireMenuGroup, QuireMenuItem, QuireIcon, QuireScrollArea } from "@quirekit/ui/vue";
import type { MdBlockInsertionTarget } from "./types";
import { mdBlockInsertionGroups } from "../../../workspace/blocks/menu";
import type { MdEditorLocale } from "../../types";
import { blockToneStyle } from "../tones";
import "./styles.css";
const props = defineProps<{
  /** Frozen block boundary or empty-line destination. */ target: MdBlockInsertionTarget;
  /** Product language. */ locale: MdEditorLocale;
  /** Whether the host supplies contacts. */ mentions: boolean;
}>();
const emit = defineEmits<{ /** Parameterized or immediate feature intent. */ select: [value: string] }>();
const groups = computed(() => mdBlockInsertionGroups(props.target, props.locale, props.mentions));
</script>
<template>
  <QuireScrollArea scrollbar-visibility="always" class="md-block-insert-scroll" data-md-block-insert-scroll>
    <QuireMenuGroup v-for="group in groups" :key="group.value" :label="group.label">
      <QuireMenuItem v-for="item in group.children" :key="item.value" :value="`${target.side}-${item.value}`" :disabled="item.disabled ?? false" @select="emit('select', item.value)">
        <template #leading><QuireIcon :name="item.icon!" :style="blockToneStyle(item.value)" /></template>{{ item.label }}
      </QuireMenuItem>
    </QuireMenuGroup>
  </QuireScrollArea>
</template>
