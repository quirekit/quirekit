<script setup lang="ts">
import { ref } from "vue";
import { QuireActionSheet, QuireButton, QuireDialogContent, QuireDialogRoot, QuireInput, QuireMenu } from "@quirekit/ui/vue";
import type { WhiteboardPageTask } from "../board/pages/types";

const props = defineProps<{ /** Current page operation. */ task: WhiteboardPageTask }>();
const name = ref("value" in props.task ? props.task.value : "");

/** @param open - Controlled overlay state. */
function update(open: boolean | undefined): void {
  if (!open) props.task.close();
}
/** @param event - Focus entering the name editor after an explicit rename. */
function selectName(event: FocusEvent): void {
  (event.target as HTMLInputElement).select();
}
</script>

<template>
  <template v-if="'items' in task">
    <QuireMenu v-if="task.kind === 'menu'" :open="true" :anchor-point="task.point" :items="task.items"
      :aria-label="task.label" :placement="task.placement" :width="task.width + 'px'" initial-focus="menu"
      @select="task.select" @update:open="update" />
    <QuireActionSheet v-else :open="true" :title="task.name" :actions="task.actions" :close-on-select="false"
      @select="task.select" @update:open="update" />
  </template>
  <QuireDialogRoot v-else :open="true" :restore-focus="false" :close-on-interact-outside="false" @update:open="update">
    <QuireDialogContent class="qk-whiteboard-overlay" :title="task.label" size="mini" height="auto">
      <form v-if="task.kind === 'rename'" @submit.prevent="task.submit(name)">
        <QuireInput width="100%" v-model="name" :aria-label="task.prompt" :placeholder="task.name" :maxlength="task.limit" autofocus @focus.once="selectName" />
      </form>
      <p v-else class="qk-whiteboard-page-prompt">{{ task.prompt }}</p>
      <template #footer>
        <QuireButton variant="ghost" @click="task.close">{{ task.cancel }}</QuireButton>
        <QuireButton variant="solid" :color="task.kind === 'remove' ? 'danger' : 'primary'" @click="task.submit(name)">{{ task.confirm }}</QuireButton>
      </template>
    </QuireDialogContent>
  </QuireDialogRoot>
</template>
