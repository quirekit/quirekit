<script setup lang="ts">
import { inject, onMounted, provide, ref, watch } from 'vue';
import { pickerFieldKey, pickerSurfaceKey } from './context';
const context = inject(pickerSurfaceKey)!;
const element = ref<HTMLElement>();
onMounted(() => { context.anchor.value = element.value; });
watch(element, value => { context.anchor.value = value; });
provide(pickerFieldKey, context);
</script>
<template>
  <div ref="element" :class="['qk-picker__anchor', !context.editable.value && context.available.value && 'qk-picker__anchor--select']" @focusin="context.openField" @click="context.openField" @keydown="context.openByKey" @pointerdown="context.bottom.value && context.openField($event)"><slot /></div>
</template>
