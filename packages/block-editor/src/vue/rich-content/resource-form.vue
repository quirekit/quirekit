<script setup lang="ts">
import { EditorToolDialog } from "@quirekit/editor-ui/vue/workspace";
import { useBlockLocale } from "../localization/use-locale";
import { computed, onBeforeUnmount, ref } from "vue";
import type { Editor, QuireJSONContent } from "@quirekit/core";
import { QuireButton, QuireInput, QuireField, QuireFileUpload, QuireIconButton, QuireIcon, QuireSegmented } from "@quirekit/ui/vue";
import type { BlockResource, RichContentRequest } from "../../rich-content/types";
import { webURL } from "../../rich-content/urls";
import { richContentOptions } from "../../resources/files";
import { blockResourceChoices, blockResourceLabels as labels, appendBlockResource, blockResourceContent, blockResourceAccept } from "../../ui/insert/drafts";

const { t, localize } = useBlockLocale();
const props=defineProps<{/** Owner. */ editor:Editor;/** Captured task. */ request:RichContentRequest;/** Commit feedback. */ error:string}>();
const emit=defineEmits<{save:[content:readonly QuireJSONContent[]];close:[]}>();
const kind=props.request.kind, gallery=kind==="imageGallery", single=kind==="audio"||kind==="video";
const items=ref<BlockResource[]>(props.request.node?.attrs.items?.map((item:BlockResource)=>({...item}))??[]);
const files=ref<File[]>([]),caption=ref(String(props.request.node?.attrs.caption??"")),columns=ref(String(props.request.node?.attrs.columns??3));
const mode=ref("file"),url=ref(""),name=ref(""),error=ref(""),busy=ref(false),progress=ref(0),dragIndex=ref<number|null>(null);
const presentation=ref(props.request.node?.isInline?"inline":"card");
const options=richContentOptions(props.editor),accept=blockResourceAccept(kind);
const canSave=computed(()=>items.value.length>0||files.value.length>0);
let controller:AbortController|undefined;
/** @param index - Item to change. @param value - New display name. */
function rename(index:number,value:string):void {items.value=items.value.map((item,i)=>i===index?{...item,name:value}:item);}
/** @param from - Source ordinal. @param to - Final ordinal. */
function move(from:number,to:number):void {
  if(from<0||to<0||from>=items.value.length||to>=items.value.length)return;
  const next=[...items.value], [item]=next.splice(from,1);next.splice(to,0,item!);items.value=next;
}
/** @param event - Native drag. @param index - Stable start ordinal. */
function drag(event:DragEvent,index:number):void {dragIndex.value=index;if(event.dataTransfer){event.dataTransfer.effectAllowed="move";event.dataTransfer.setData("text/plain",items.value[index]!.id);}}
/** @param index - Final ordering target. */
function drop(index:number):void {if(dragIndex.value!==null)move(dragIndex.value,index);dragIndex.value=null;}
/** Adds a durable remote source to the draft; no document mutation. */
function addURL():void {
  try {items.value=appendBlockResource(kind,items.value,url.value,name.value,t(labels[kind]!));files.value=[];url.value="";name.value="";error.value="";}
  catch(cause){error.value=cause instanceof Error?cause.message:"请输入完整的 http 或 https 文件地址";}
}
/** Prepares files under a cancellable source-bound task, then commits all changes once. */
async function save():Promise<void> {
  if(busy.value)return;error.value="";busy.value=true;progress.value=0;const task=controller=new AbortController();
  try {
    const content=await blockResourceContent(props.editor,props.request,{items:items.value,files:files.value,caption:caption.value,columns:columns.value,inline:presentation.value==="inline"},task.signal,value=>progress.value=value);
    if(content)emit("save",content);
  } catch(cause) {if(!task.signal.aborted)error.value=cause instanceof Error?cause.message:"文件读取失败，请重试";}
  finally {if(!task.signal.aborted)busy.value=false;}
}
/** Cancels both file reading and the uncommitted document changes. */
function close():void {controller?.abort();emit("close");}
onBeforeUnmount(()=>controller?.abort());
</script>
<template>
  <EditorToolDialog open :restore-focus="false" @update:open="!$event&&close()"
    :title="t('{action}{kind}', { action: request.node ? t('编辑') : t('插入'), kind: t(labels[kind]!) })" size="medium" :error-text="t(props.error||error)">
      <div class="qk-rich-form">
        <div v-if="items.length" class="qk-rich-resource-list" :aria-label="t(gallery ? '图片顺序' : '已选文件')">
          <div v-for="(item,index) in items" :key="item.id" class="qk-rich-resource-row" :draggable="gallery&&!busy" @dragstart="drag($event,index)" @dragend="dragIndex=null" @dragover.prevent @drop.prevent="drop(index)">
            <QuireIcon v-if="gallery" name="gripVertical" />
            <img v-if="gallery" :src="item.src" :alt="item.alt||item.name" draggable="false" />
            <QuireIcon v-else :name="single?kind==='audio'?'headphones':'video':'paperclip'" :size="24" />
            <QuireInput :model-value="item.name" :aria-label="t('文件名称 {index}', { index: index + 1 })" width="100%" :disabled="busy" @update:model-value="rename(index,$event)" />
            <div class="qk-rich-row-actions">
              <QuireIconButton v-if="gallery" :label="t('前移图片 {index}', { index: index + 1 })" variant="ghost" :disabled="busy||index===0" @click="move(index,index-1)"><QuireIcon name="moveUp" /></QuireIconButton>
              <QuireIconButton v-if="gallery" :label="t('后移图片 {index}', { index: index + 1 })" variant="ghost" :disabled="busy||index===items.length-1" @click="move(index,index+1)"><QuireIcon name="moveDown" /></QuireIconButton>
              <QuireIconButton :label="t('移除文件 {index}', { index: index + 1 })" variant="ghost" :disabled="busy" @click="items=items.filter(r=>r.id!==item.id)"><QuireIcon name="trash" /></QuireIconButton>
            </div>
          </div>
        </div>
        <QuireSegmented v-model="mode" :label="t('文件来源')" :disabled="busy" :items="localize(blockResourceChoices.sources)" />
        <QuireFileUpload v-if="mode==='file'" v-model="files" :label="t(items.length ? single ? '替换文件' : '添加文件' : '选择文件')" :accept="accept" :multiple="!single" :max-files="single?1:Math.max(0,24-items.length)" :max-file-size="options.maxFileSize" :disabled="busy||!single&&items.length>=24" />
        <div v-else class="qk-rich-form">
          <QuireField :label="t('文件地址')"><template #default="{controlProps}"><QuireInput v-bind="controlProps" v-model="url" type="url" width="100%" placeholder="https://" :disabled="busy" /></template></QuireField>
          <QuireField :label="t('文件名称')"><template #default="{controlProps}"><QuireInput v-bind="controlProps" v-model="name" width="100%" :placeholder="t('可选，默认取链接中的文件名')" :disabled="busy" /></template></QuireField>
          <QuireButton variant="soft" :disabled="!webURL(url)||busy" @click="addURL">{{single&&items.length?t('替换链接'):t('添加链接')}}</QuireButton>
        </div>
        <QuireSegmented v-if="gallery" v-model="columns" :label="t('每行图片数')" :disabled="busy" :items="localize(blockResourceChoices.columns)" />
        <QuireSegmented v-if="kind==='attachment'&&!request.node" v-model="presentation" :label="t('附件展示方式')" :disabled="busy" :items="localize(blockResourceChoices.styles)" />
        <QuireField :label="t('说明')"><template #default="{controlProps}"><QuireInput v-bind="controlProps" v-model="caption" width="100%" :placeholder="t('可选')" :disabled="busy" /></template></QuireField>
        <p v-if="busy" role="status" class="qk-rich-help">{{ t("正在准备文件") }} {{progress}}%</p>
      </div>
      <template #footer><QuireButton variant="text" @click="close">{{ t("取消") }}</QuireButton><QuireButton variant="solid" color="primary" :disabled="!canSave||busy" @click="save">{{busy?t('正在准备…'):request.node?t('保存'):t('插入')}}</QuireButton></template>
  </EditorToolDialog>
</template>
