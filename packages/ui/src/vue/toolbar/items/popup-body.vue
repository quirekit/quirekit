<script setup lang="ts">
import type { QuireKitToolbarRendererScope, QuireKitToolbarRenderers } from "./types";
import { toolbarPopupContent } from "../../../components/toolbar/presentation/popup";
import QuirePopoverContent from "../../popover/content.vue";
defineProps<{
  /** Live entry state and execution bridge. */
  scope: QuireKitToolbarRendererScope;
  /** Named application popup bodies. */
  renderers: QuireKitToolbarRenderers;
}>();
defineSlots<{
  /** Application fallback when no registered body is provided. */
  content?: (scope: QuireKitToolbarRendererScope) => unknown;
}>();
</script>
<template>
  <QuirePopoverContent v-bind="toolbarPopupContent(scope.item).content" :aria-label="scope.item.label" :show-arrow="false">
    <template v-if="scope.expanded">
    <component v-if="scope.item.contentRenderer && renderers[scope.item.contentRenderer]"
      :is="renderers[scope.item.contentRenderer]" :scope="scope" />
    <slot v-else name="content" v-bind="scope" />
    </template>
  </QuirePopoverContent>
</template>
