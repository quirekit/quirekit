<script setup lang="ts">
import { QuireEmojiPicker } from "@quirekit/ui/vue";
import type { bindBlockContainers } from "../../containers/host";
import type { BlockContainerTarget } from "../../containers/types";
import ContainerForm from "./form.vue";

defineProps<{
  /** Captured document identity. */ target: BlockContainerTarget;
  /** Shared form commands for both anchored and compact layouts. */ host: ReturnType<typeof bindBlockContainers>;
}>();
</script>
<template>
  <QuireEmojiPicker v-if="target.mode === 'emoji'" autofocus @select="host.apply({ emoji: $event.value })" />
  <ContainerForm v-else :target="target" @apply="host.apply" @cancel="host.close(true)" @unwrap="host.dissolve()" @remove="host.dissolve(true)" />
</template>
