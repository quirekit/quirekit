<script setup lang="ts">
import { QuireIcon, QuireMenu, QuireToolbarDisclosure,
  type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";

const props = defineProps<{
  /** Public toolbar state, file actions and execution bridge. */
  scope: QuireKitToolbarRendererScope;
}>();
/** @param value - File action accepted by the public menu. */
function select(value: string): void {
  props.scope.execute(value);
  props.scope.setExpanded(false);
}
</script>

<template>
  <QuireMenu v-bind="scope.item.overlayProps" :open="scope.expanded" :aria-label="scope.item.label" :items="scope.item.items ?? []" @select="select"
    @update:open="scope.setExpanded($event === true)">
    <template #trigger>
      <QuireToolbarDisclosure :toggle-on-click="false" :label="scope.item.label" :indicator="false" popup="menu"
        :expanded="scope.expanded" :disabled="scope.disabled" @update:expanded="scope.setExpanded">
        <QuireIcon :name="scope.item.icon" />
      </QuireToolbarDisclosure>
    </template>
  </QuireMenu>
</template>
