<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { QuireButton } from "@quirekit/ui/vue";
import { WhiteboardEditor } from "../../../src/vue";
import type { WhiteboardEditor as Runtime } from "../../../src/board/types";
import { openRoom } from "./session";
import type { Session } from "./types";
defineProps<{ en: boolean; extensions: readonly import("../../../src").AnyExtension[] }>();
const session = shallowRef<Session>(),
  failed = ref(false);
let disposed = false,
  leave: (() => void) | undefined;
onMounted(async () => {
  try {
    const room = await openRoom(() => {
      failed.value = true;
    });
    if (disposed) room.close();
    else session.value = room;
  } catch {
    failed.value = true;
  }
});
/** @param runtime - A separate editor with no access to the visitor's drafts. */
function ready(runtime: Runtime): void {
  const room = session.value!;
  try {
    if (!runtime.connectRoom) throw new Error("adapter");
    leave = runtime.connectRoom(room.transport, room.document);
  } catch {
    failed.value = true;
    room.close();
  }
}
/** Explicit navigation without loading any invitation into the personal workspace. */
function exit(): void {
  history.replaceState(null, "", location.pathname);
  location.reload();
}
onBeforeUnmount(() => {
  disposed = true;
  leave?.();
  session.value?.close();
});
</script>
<template>
  <WhiteboardEditor
    v-if="session"
    :document="session.document"
    :extensions="extensions"
    :transport="session.transport"
    :read-only="failed || session.readOnly"
    :title="en ? 'Shared board' : '共享白板'"
    @ready="ready"
  >
    <template #status>
      <span class="board-room-access">{{
        failed ? (en ? "Disconnected" : "连接已断开") : session.readOnly ? (en ? "View only" : "仅查看") : en ? "Can edit" : "可编辑"
      }}</span>
    </template>
    <template #actions>
      <QuireButton variant="ghost" @click="exit">{{ en ? "Leave" : "退出" }}</QuireButton>
    </template>
  </WhiteboardEditor>
  <div v-else class="board-room-wait">
    <span role="status">{{
      failed ? (en ? "Invitation expired or unavailable" : "邀请已失效或无法连接") : en ? "Joining…" : "正在加入…"
    }}</span>
    <QuireButton variant="outline" @click="exit">{{ en ? "My board" : "返回个人白板" }}</QuireButton>
  </div>
</template>
<style>
/* Permission and connection state must remain visible when the ordinary local-save hint collapses. */
.preview .qk-whiteboard-editor__status:has(.board-room-access) {
  display: inline-flex;
  white-space: nowrap;
}
.board-room-wait {
  display: grid;
  justify-items: center;
  align-content: center;
  height: 100%;
  gap: var(--qk-space-inline-loose, 12px);
}
</style>
