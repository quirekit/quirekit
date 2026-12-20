<script setup lang="ts">
defineProps<{
  /** Accessible and hover text for the current save state. */
  label: string;
}>();
</script>

<template>
  <span role="status" :aria-label="label" :title="label" />
</template>
