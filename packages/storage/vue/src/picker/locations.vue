<script setup lang="ts">
import type { projectStorageLocations } from "@quirekit/storage/workspace";
import { QuireButton, QuireIcon } from "@quirekit/ui/vue";

defineProps<{
  /** Providers in host order for this section. */
  items: ReturnType<typeof projectStorageLocations>["primary"];
  /** Localized availability hint, visually separated from the provider name. */
  unavailable: string;
  /** Prevent new requests while another selection is in progress. */
  locked: boolean;
}>();
defineEmits<{
  /** Resolve the provider in the shared picker session. */
  choose: [id: string];
}>();
</script>

<template>
  <div class="storage-locations__options">
    <QuireButton v-for="item of items" :key="item.id" layout="content" class="storage-location"
      :aria-label="item.name" :disabled="locked || item.disabled" @click="$emit('choose', item.id)">
      <img v-if="item.logo" class="storage-location__logo" :src="item.logo" alt="" draggable="false" />
      <span v-else class="storage-location__fallback" aria-hidden="true"><QuireIcon name="folder" :size="24" /></span>
      <span class="storage-location__name">
        {{ item.label }}
        <span v-if="item.disabled" class="storage-location__unavailable">{{ unavailable }}</span>
      </span>
    </QuireButton>
  </div>
</template>
