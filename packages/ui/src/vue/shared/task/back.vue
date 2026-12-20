<script setup lang="ts">
import QuireIconButton from "../../button/icon-button.vue";
import QuireIcon from "../../icon/icon.vue";
import { useQuireKitMessages } from "../../locale-provider/context";

const text = useQuireKitMessages("actionMenu");
</script>

<template>
  <QuireIconButton class="qk-panel-back" variant="text" :label="text.back">
    <QuireIcon name="chevronLeft" :size="20" />
  </QuireIconButton>
</template>
