<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, onBeforeUnmount, shallowRef, watch } from "vue";
import type { Node as PMNode } from "@quirekit/pm";
import { QuireIcon } from "@quirekit/ui/vue";
import type { RichContentSurface } from "../../rich-content/types";
import { createBlockDivider, blockDividerOffset } from "../../columns/divider";
import { blockResourceActions } from "../../ui/objects/actions";
import ObjectToolbar from "../objects/toolbar.vue";

const { t, locale } = useBlockLocale();
const props=defineProps<{/** Retained layout. */ surface:RichContentSurface;/** Current source. */ node:PMNode;/** Live policy. */ editable:boolean}>();
const widths=computed(()=>props.node.attrs.widths as number[]);
const preview=shallowRef<{ index:number; widths:number[] }|null>(null);
const displayed=computed(()=>preview.value?.widths??widths.value);
const actions = computed(() => blockResourceActions(props.surface, props.node, props.editable, locale.value));
const resize=createBlockDivider(props.surface,()=>props.editable,value=>preview.value=value);
const {drag,key}=resize;
/** @param index - Divider index. @returns Divider position accounting for fixed column gaps. */
function divider(index:number):string {return blockDividerOffset(displayed.value,index);}
watch(()=>props.editable,value=>{if(!value)resize.cancel();});
onBeforeUnmount(()=>resize.cancel());
</script>
<template>
  <ObjectToolbar :surface="surface" :label="actions.label" :items="actions.tools" @execute="actions.execute($event.value)" />
  <button v-for="(_,index) in widths.slice(0,-1)" v-show="editable" :key="index" class="qk-rich-column-divider" data-rich-interactive :data-resizing="preview?.index===index||undefined"
    :style="{left:divider(index)}" role="separator" aria-orientation="vertical" :aria-label="t('调整第 {index} 栏宽度', { index: index + 1 })"
    :aria-valuenow="Math.round(displayed[index]!)" :aria-valuemin="Math.max(10,widths[index]!+widths[index+1]!-80)" :aria-valuemax="Math.min(80,widths[index]!+widths[index+1]!-10)"
    @pointerdown="drag($event,index)" @keydown="key($event,index)">
    <span class="qk-rich-column-grip" aria-hidden="true"><QuireIcon name="gripVertical" :size="12" /></span>
  </button>
</template>
