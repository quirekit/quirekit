<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { QuireButton,QuireIcon,QuireIconButton,QuireInput,QuireDialogRoot,QuireDialogContent } from "@quirekit/ui/vue";
import { bookActions,bookMessages,bookWarning,visibleBooks } from "../books/messages";
import { initialFiles } from "../books/state";
import { createWhiteboardFiles } from "../books/session";
import type { FilesHost,FilePage } from "../books/types";
import type { WhiteboardEditor } from "../board/types";

const props=defineProps<Pick<FilesHost,"options"|"source"|"title"|"locale">>();
const emit=defineEmits<{/** Leave the catalog without changing the outer board. */dismiss:[]}>();
defineSlots<{/** @param context - Loaded scene, readiness and change notifications. @returns Page workspace. */
 default(context:{page:FilePage;ready:(editor:WhiteboardEditor)=>void;change:()=>void}):unknown}>();
const root=ref<HTMLElement>(), input=ref<HTMLInputElement>(),name=ref(""),jump=ref("");
const state=shallowRef(initialFiles());
const session=shallowRef<ReturnType<typeof createWhiteboardFiles>>();
const text=computed(()=>bookMessages(props.locale)), rows=computed(()=>visibleBooks(state.value));
const question=computed(()=>state.value.question),page=computed(()=>state.value.page);
const warning=computed(()=>question.value?bookWarning(question.value.action,props.locale):"");
watch(question,q=>{name.value=q?.name??"";},{flush:"sync"});
let offset=0,returned="",restore=false;
watch(page,p=>{jump.value=p?String(p.index+1):"";if(p)restore=true;});
watch([page,()=>state.value.busy],([p,busy])=>{
 if(p||busy||!restore)return;
 restore=false;
 void nextTick(()=>{
 const catalog=root.value?.querySelector(".qk-books__catalog");
 if(catalog)catalog.scrollTop=offset;
 const match=Array.from(catalog?.querySelectorAll<HTMLButtonElement>("[data-passage]")??[]).find(node=>node.dataset.location===returned);
 (match??root.value)?.focus({preventScroll:true});
});});
onMounted(()=>{
 root.value!.focus();
 session.value=createWhiteboardFiles({...props, owner:root.value!.ownerDocument, changed:v=>{state.value=v;},dismiss:()=>emit("dismiss")});
});
onBeforeUnmount(()=>session.value?.close());
/** @param event - Browser file picker. */
function upload(event:Event):void {
 const field=event.target as HTMLInputElement,file=field.files?.[0];field.value="";
 if(file)void session.value?.importFile(file);
}
/** Submit a real page number or revert a mistyped one. */
function go():void {
 const n=Number(jump.value);
 if(Number.isInteger(n)&&n>=1&&n<=(state.value.current?.pages.length??0))void session.value?.move(n-1);
 jump.value=String((page.value?.index??0)+1);
}
/** @param event - Handle file shortcuts after the editor has had first refusal. */
function key(event:KeyboardEvent):void{
 if(event.defaultPrevented||event.isComposing||question.value)return;
 if(!page.value&&event.key==="Escape")session.value?.back();
 if(page.value&&(event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="s"){event.preventDefault();void session.value?.move("save");}
}
</script>
<template>
 <section ref="root" class="qk-books qk-scrollbars" role="dialog" aria-modal="true" :aria-label="text.title" :aria-busy="state.busy" :lang="locale" tabindex="-1" @keydown="key">
  <template v-if="session">
   <header class="qk-books__top">
    <QuireIconButton variant="ghost" :label="page?text.back:text.close" :disabled="state.busy" @click="session.back"><QuireIcon name="arrowLeft"/></QuireIconButton>
    <h2 :title="state.current?.title">{{ state.current?.title??text.title }}</h2>
    <template v-if="page">
      <span role="status" class="qk-books__status">{{text[state.status]}}</span>
      <QuireButton variant="solid" color="primary" :disabled="state.busy||!state.ready" @click="session.move('save')">{{text.save}}</QuireButton>
    </template>
   </header>
   <div v-if="state.error&&!question" class="qk-books__error" role="alert">{{state.error}}
    <QuireButton v-if="!page" variant="outline" @click="session.refresh">{{text.refresh}}</QuireButton>
    <template v-if="page">
     <QuireButton variant="outline" @click="session.ask('rescue')">{{text.rescue}}</QuireButton>
     <QuireButton variant="ghost" @click="session.ask('leave')">{{text.leave}}</QuireButton>
    </template>
   </div>
   <template v-if="page && state.current">
    <div class="qk-books__canvas" :inert="state.switching" :data-page="page.index+1" :data-ready="state.ready">
     <slot :page="page" :ready="editor=>session?.ready(page!.key,editor)" :change="()=>session?.change(page!.key)" />
    </div>
    <form class="qk-books__pager" @submit.prevent="go">
     <span v-if="page.info.title" :title="page.info.title">{{ page.info.title }}</span>
     <QuireIconButton :label="text.prev" variant="ghost" :disabled="state.busy||page.index===0" @click="session.move(page.index-1)"><QuireIcon name="chevronLeft"/></QuireIconButton>
     <QuireInput width="64px" inputmode="numeric" v-model="jump" :aria-label="text.jump" :maxlength="4" @focus="($event.target as HTMLInputElement).select()" />
     <span>/ {{state.current.pages.length}}</span>
     <QuireIconButton :label="text.next" variant="ghost" :disabled="state.busy||page.index+1>=state.current.pages.length" @click="session.move(page.index+1)"><QuireIcon name="chevronRight"/></QuireIconButton>
     <QuireIconButton variant="outline" :label="text.add" :disabled="state.busy||state.current.pages.length>=2048" @click="session.move('add')"><QuireIcon name="plus"/></QuireIconButton>
    </form>
   </template>
   <div v-else class="qk-books__catalog" @scroll="offset=($event.currentTarget as HTMLElement).scrollTop">
    <div class="qk-books__body">
     <div class="qk-books__actions">
      <QuireButton variant="solid" color="primary" :disabled="state.busy" @click="session.ask('new')">{{text.new}}</QuireButton>
      <QuireButton variant="outline" :disabled="state.busy" @click="session.ask('snapshot')">{{text.snapshot}}</QuireButton>
      <QuireButton variant="outline" :disabled="state.busy" @click="input?.click()">{{text.import}}</QuireButton>
      <input type="file" hidden ref="input" accept=".qbook,.qboard,.excalidraw,.json" @change="upload"/>
     </div>
     <p>{{text.local}}</p>
     <QuireInput width="100%" type="search" :aria-label="text.find" :placeholder="text.find" :model-value="state.filter" @update:model-value="session.filter"/>
     <template v-if="state.search.hits.length">
      <h3>{{text.results}}</h3>
      <article v-for="hit in state.search.hits" :key="hit.book+':'+hit.index+':'+hit.row" class="qk-books__row">
       <button type="button" class="qk-books__file" :data-passage="hit.origin" :data-location="hit.book+':'+hit.page+':'+hit.row" :disabled="state.busy" @click="returned=hit.book+':'+hit.page+':'+hit.row;session.locate(hit)">
        <img v-if="hit.preview?.startsWith('data:image/png;base64,')" :src="hit.preview" alt=""/>
        <span><strong>{{hit.entry.title}}</strong><small>{{text.location(hit)}}</small><span>{{hit.excerpt}}</span></span>
       </button>
       <QuireButton v-if="hit.origin==='ink'||hit.origin==='corrected'" variant="ghost" :disabled="state.busy" @click="session.correct(hit)">{{text.correct}}</QuireButton>
      </article>
      <QuireButton v-if="state.search.more" variant="outline" @click="session.more">{{text.loadMore}}</QuireButton>
     </template>
     <h3 v-if="rows.length||!state.search.hits.length">{{state.filter?text.documents:text.recent}}</h3>
     <p role="alert" v-if="state.unreadable">{{text.warning}}</p>
     <p v-if="!rows.length&&!state.busy&&!state.search.hits.length">{{state.filter?text.none:text.empty}}</p>
     <article v-for="row in rows" :key="row.id" class="qk-books__row">
      <button class="qk-books__file" :disabled="state.busy" @click="session.ask('open',row)">
       <QuireIcon name="whiteboard" :size="20"/>
       <span><strong :title="row.title">{{row.title}}</strong>
        <small>{{text.count(row.pages.length)}} · {{text.date(row.updated)}} · {{row.id.slice(0,8)}} <b v-if="row.draft">{{text.draftHint}}</b></small>
        <small v-if="!row.draft" :data-index="state.search.status.get(row.id)?.phase">{{text.state(state.search.status.get(row.id))}}</small>
       </span>
      </button>
      <QuireIconButton variant="ghost" :label="text.more" :aria-expanded="state.expanded===row.id" @click="session.toggle(row.id)"><QuireIcon name="moreHorizontal"/></QuireIconButton>
      <div class="qk-books__actions" v-if="state.expanded===row.id">
       <QuireButton v-for="action in bookActions(row,state.search)" :key="action" variant="ghost" :color="action==='remove'?'danger':'neutral'"
         :disabled="state.busy" @click="session.ask(action,row)">{{text[action]}}</QuireButton>
      </div>
     </article>
    </div>
   </div>
   <QuireDialogRoot v-if="question" :open="true" :close-on-interact-outside="false" @update:open="v=>{if(!v&&!state.busy)session?.cancel()}">
    <QuireDialogContent class="qk-whiteboard-overlay" :title="text[question.action]" size="mini" height="auto">
     <form v-if="question.name!==undefined" @submit.prevent="session.confirm(name)">
      <QuireInput width="100%" v-model="name" :aria-label="question.hit?text.correction:text.name" :maxlength="question.hit?2000:240" autofocus @focus.once="($event.target as HTMLInputElement).select()"/>
      <p v-if="question.hit">{{text.correctHint}}</p>
     </form>
     <p v-else class="qk-books__warning">{{question.entry?.title}} · {{warning}}</p>
     <p v-if="state.error" role="alert">{{state.error}}</p>
     <template #footer>
      <QuireButton variant="ghost" :disabled="state.busy" @click="session.cancel">{{text.cancel}}</QuireButton>
      <QuireButton variant="solid" :color="['remove','discard','leave','clear'].includes(question.action)?'danger':'primary'" :disabled="state.busy||question.name!==undefined&&!name.trim()" @click="session.confirm(name)">{{text[question.action]}}</QuireButton>
     </template>
    </QuireDialogContent>
   </QuireDialogRoot>
  </template>
 </section>
</template>
