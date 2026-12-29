<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from "vue";
import {
  QuireButton,
  QuireIconButton,
  QuireIcon,
  QuireInput,
  QuirePopoverRoot,
  QuirePopoverContent,
  QuirePopoverTrigger,
  QuireTooltipRoot,
  QuireTooltipContent,
  QuireTooltipTrigger
} from "@quirekit/ui/vue";
import type { WhiteboardEditor } from "../../../src/board/types";
import { openRoom } from "./session";
import type { Session } from "./types";
const props = defineProps<{ en: boolean; runtime: WhiteboardEditor }>();
const open = ref(false),
  pending = ref(false),
  failed = ref(false);
const session = shallowRef<Session>(),
  copied = ref("");
const available = !!window.crypto?.subtle;
const label = computed(() => (session.value ? (props.en ? "Manage sharing" : "管理分享") : props.en ? "Share" : "分享"));
const rows = computed(() => [
  { key: "view" as const, label: props.en ? "View only" : "仅查看" },
  { key: "edit" as const, label: props.en ? "Can edit" : "可编辑" }
]);
let leave: (() => void) | undefined,
  disposed = false;
/** Publish a shared document only on an explicit action. */
async function start(): Promise<void> {
  if (pending.value || session.value) return;
  pending.value = true;
  failed.value = false;
  try {
    const current = props.runtime;
    const room = await openRoom(() => {
      session.value = undefined;
    }, await current.getScene());
    if (disposed || props.runtime !== current || !current.connectRoom) {
      room.close(true);
      return;
    }
    try {
      leave = current.connectRoom(room.transport, room.document);
      session.value = room;
    } catch (error) {
      room.close(true);
      throw error;
    }
  } catch {
    failed.value = true;
  } finally {
    pending.value = false;
  }
}
/** Revoke both links and keep the local drawing open. */
function end(): void {
  session.value?.close(true);
  leave?.();
  copied.value = "";
  open.value = false;
}
/** @param key - Server-enforced link permission. */
async function copy(key: "edit" | "view"): Promise<void> {
  const link = session.value?.links?.[key];
  if (!link) return;
  try {
    await navigator.clipboard.writeText(link);
    copied.value = key;
  } catch {
    copied.value = "manual";
  }
}
onBeforeUnmount(() => {
  disposed = true;
  end();
});
</script>
<template>
  <QuirePopoverRoot v-model:open="open" placement="bottom-end">
    <QuireTooltipRoot :disabled="open" placement="bottom">
      <QuirePopoverTrigger as-child>
        <QuireTooltipTrigger as-child>
          <QuireIconButton :label="label" variant="ghost" size="sm" :class="{ 'board-share-live': session }"
            ><QuireIcon :name="session ? 'users' : 'share2'" :size="16"
          /></QuireIconButton>
        </QuireTooltipTrigger>
      </QuirePopoverTrigger>
      <QuireTooltipContent :content="label" />
    </QuireTooltipRoot>
    <QuirePopoverContent width="min(292px, calc(100vw - 24px))">
      <section class="board-share">
        <strong>{{ en ? "Share this board" : "分享整份白板" }}</strong>
        <template v-if="session?.links">
          <div class="board-share-row" v-for="row in rows" :key="row.key">
            <span>{{ row.label }}</span>
            <QuireInput
              readonly
              width="100%"
              :model-value="session.links[row.key]"
              :aria-label="row.label + (en ? ' link' : '链接')"
              @focus="($event.target as HTMLInputElement)?.select()"
            />
            <QuireIconButton
              :label="(en ? 'Copy ' : '复制') + row.label + (en ? ' link' : '链接')"
              variant="ghost"
              @click="copy(row.key)"
              ><QuireIcon :name="copied === row.key ? 'check' : 'copy'"
            /></QuireIconButton>
          </div>
          <span role="status">{{
            copied === "manual"
              ? en
                ? "Select and copy the link"
                : "请手动复制链接"
              : en
              ? "Links expire in 24 hours"
              : "链接 24 小时内有效"
          }}</span>
          <QuireButton variant="ghost" color="danger" @click="end">{{ en ? "Stop sharing" : "结束分享" }}</QuireButton>
        </template>
        <span v-else-if="!available">{{ en ? "Open over HTTPS to share." : "请用 HTTPS 打开白板后分享" }}</span>
        <template v-else>
          <span>{{ en ? "Anyone with the link can access all pages." : "获得链接的人可访问所有页面" }}</span>
          <span v-if="failed" role="alert">{{ en ? "Can't connect to the relay" : "无法连接协作服务" }}</span>
          <QuireButton color="primary" variant="solid" :disabled="pending" @click="start">{{
            pending ? (en ? "Connecting…" : "连接中…") : en ? "Create links" : "创建分享链接"
          }}</QuireButton>
        </template>
      </section>
    </QuirePopoverContent>
  </QuirePopoverRoot>
</template>
<style>
.board-share {
  display: grid;
  gap: var(--qk-space-inline-loose, 12px);
  font-size: var(--qk-type-body-font-size, 14px);
}
.board-share-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--qk-space-inline-tight);
}
.board-share-live {
  color: var(--qk-color-text-brand);
}
</style>
