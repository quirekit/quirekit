<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted, ref } from "vue";
import { connectModalNotices } from "../../components/toast/modal";
import { persistentElementsKey } from "./context";

const persistent = inject(persistentElementsKey, () => []);
const marker = ref<HTMLElement>();
let disconnect: (() => void) | undefined;
onMounted(() => { disconnect = connectModalNotices(marker.value!, persistent()); });
onBeforeUnmount(() => disconnect?.());
</script>

<template><span ref="marker" hidden /></template>
