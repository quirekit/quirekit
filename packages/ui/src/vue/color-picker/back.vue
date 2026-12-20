<script setup lang="ts">
import QuireButton from "../button/button.vue";
import QuireIcon from "../icon/icon.vue";
import { useQuireKitMessages } from "../locale-provider/context";

const text = useQuireKitMessages("colorPicker");
</script>

<template>
  <QuireButton class="qk-color-picker__back" variant="text" color="neutral">
    <template #leading><QuireIcon name="chevronLeft" /></template>
    {{ text.back }}
  </QuireButton>
</template>
