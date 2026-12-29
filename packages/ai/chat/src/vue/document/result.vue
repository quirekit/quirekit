<script setup lang="ts">
import { computed, shallowRef, watchEffect } from "vue";
import { QuireButton, QuireDialogRoot, QuireDialogContent, QuireSpace, QuireTypography } from "@quirekit/ui/vue";
import type { AiChatController, AiChatSnapshot } from "../../types";
import DocumentComparison from "./comparison.vue";
import type { AiChatDesignChoice, AiChatOutcome } from "../../document/types";
import { createChatResult } from "../../document/result";

const props = defineProps<{
  /** Live document result for this answer. */
  readonly result: AiChatOutcome;
  /** Shared document commands. */
  readonly controller: AiChatController;
  /** Current operation and queue state. */
  readonly snapshot: AiChatSnapshot;
  /** Workspace language. */
  readonly locale: "zh-CN" | "en";
}>();
const emit = defineEmits<{
  /** Append an editable follow-up. */
  draft: [prompt: string];
  /** The host revealed a change in the document. */
  located: [];
}>();
const card = computed(() => createChatResult(props.controller, props.result, props.locale));
const state = shallowRef(card.value.getSnapshot());
watchEffect(cleanup => {
  const owner = card.value;
  state.value = owner.getSnapshot();
  cleanup(owner.subscribe(() => { state.value = owner.getSnapshot(); }));
});
const actions = computed(() => card.value.actions(props.snapshot, state.value));
const text = computed(() => card.value.text);

/** @param choice - Selected design, applied by the editor before drafting a follow-up. */
function choose(choice: AiChatDesignChoice): void {
  const prompt = card.value.choose(choice);
  if (prompt !== undefined) emit("draft", prompt);
}
</script>

<template>
  <section class="qk-ai-chat__result" data-ai-document-result>
    <QuireTypography variant="control">{{ result.title }}</QuireTypography>
    <QuireTypography v-if="result.detail" variant="helper">{{ result.detail }}</QuireTypography>
    <template v-if="card.designs.length && !state.chosen">
      <article v-for="(choice, i) in card.designs" :key="i" class="qk-ai-chat__design" data-ai-design>
        <div class="qk-ai-chat__samples" tabindex="0">
          <img v-for="(sample, j) in choice.samples" :key="j" :src="sample" :alt="choice.label + ' · ' + (j + 1)" loading="lazy" />
        </div>
        <QuireSpace justify="between" block>
          <QuireTypography variant="control">{{ choice.label }}</QuireTypography>
          <QuireButton :disabled="actions.blocked" size="xs" variant="soft" color="primary" @click="choose(choice)">{{ text.apply }}</QuireButton>
        </QuireSpace>
      </article>
      <QuireButton v-if="result.moreDesigns" :disabled="actions.blocked" size="xs" variant="text" @click="emit('draft', result.moreDesigns)">{{ text.more }}</QuireButton>
    </template>
    <QuireTypography v-if="state.chosen" variant="helper">{{ text.applied }} · {{ state.chosen }}</QuireTypography>
    <QuireSpace gap="inlineTight" block>
      <QuireButton v-if="result.show" size="xs" variant="soft" @click="card.show() && emit('located')">{{ text.show }}</QuireButton>
      <QuireButton v-if="result.compare && !state.chosen" size="xs" variant="soft" :disabled="actions.blocked" @click="card.compare()">{{ text.compare }}</QuireButton>
      <QuireButton v-if="!result.designs" size="xs" variant="text" :disabled="actions.blocked" @click="emit('draft', text.draft)">{{ text.revise }}</QuireButton>
      <QuireButton v-if="result.download" size="xs" variant="soft" :disabled="actions.blocked" @click="card.download()">{{ result.deliveryLabel ?? text.download }}</QuireButton>
      <QuireButton v-if="result.restore && !state.chosen" size="xs" variant="ghost" :disabled="actions.blocked" data-ai-restore @click="card.confirm(true)">{{ text.restore }}</QuireButton>
    </QuireSpace>
    <QuireTypography v-if="state.notice" role="status" variant="helper">{{ state.notice }}</QuireTypography>
    <DocumentComparison v-if="state.comparison" :comparison="state.comparison" :locale="locale" :index="state.index"
      :count="card.count" :busy="actions.blocked" @move="card.compare" @close="card.close" />
    <QuireDialogRoot :open="state.confirming" @update:open="card.confirm">
      <QuireDialogContent :title="text.confirm" :description="text.warning">
        <template #footer>
          <QuireButton size="sm" variant="ghost" @click="card.confirm(false)">{{ text.cancel }}</QuireButton>
          <QuireButton size="sm" :disabled="actions.blocked" variant="soft" data-ai-restore-document @click="card.restore(false)">{{ text.document }}</QuireButton>
          <QuireButton v-if="actions.joint" size="sm" :disabled="actions.blocked" data-ai-restore-both @click="card.restore(true)">{{ text.both }}</QuireButton>
        </template>
      </QuireDialogContent>
    </QuireDialogRoot>
  </section>
</template>
