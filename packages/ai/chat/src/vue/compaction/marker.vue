<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireButton, QuireCollapsible, QuireIcon, QuireShimmer } from "@quirekit/ui/vue";
import { QuireMarkdown } from "@quirekit/incremark/vue";
import type { AiChatCompaction } from "../../conversations/types";
import { chatCompactionView, readableSummary } from "../../transcript/compaction/label";
import { useElapsed } from "../format/elapsed";

const props = defineProps<{
  /** State and outcome; absent on markers stored before compactions were reported. */
  readonly compaction: AiChatCompaction | undefined;
  /** Whether this compaction runs on its own and can be stopped here. */
  readonly stoppable: boolean;
  /** Whether a failed compaction can be started again here. */
  readonly retryable: boolean;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
}>();
defineEmits<{
  /** Stop the running compaction. */
  stop: [];
  /** Compact again after a failure. */
  retry: [];
}>();
const open = ref(false);
const all = ref(false);
const time = useElapsed(() => ({ running: props.compaction?.status === "running", startedAt: props.compaction?.startedAt, endedAt: props.compaction?.endedAt }), () => props.locale);
const view = computed(() => chatCompactionView(props.compaction, props.locale, time.value, all.value));
</script>

<template>
  <section class="qk-ai-fold" :data-status="view.status" :aria-label="view.title">
    <span class="qk-ai-fold__sheets" aria-hidden="true"><i v-for="line in 5" :key="line"></i></span>
    <QuireCollapsible v-if="view.status === 'completed' && compaction?.summary" v-model:open="open" :title="view.title" variant="plain" trigger-variant="text" indicator-placement="inline" lazy-mount>
      <template #trigger><span class="qk-ai-work__line"><span class="qk-ai-work__text">{{ view.title }}</span><span v-if="view.sizes" class="qk-ai-work__time">{{ view.sizes }}</span></span></template>
      <div class="qk-ai-fold__body">
        <p class="qk-ai-fold__note">{{ view.note }}</p>
        <template v-if="view.requests.length">
          <h4>{{ view.requestsTitle }}<span>{{ view.count }}</span></h4>
          <p v-for="(request, index) in view.requests" :key="index" class="qk-ai-fold__request" dir="auto">{{ request }}</p>
          <QuireButton v-if="view.more" size="xs" variant="text" @click="all = true">{{ view.more }}</QuireButton>
        </template>
        <template v-if="view.plan?.length">
          <h4>{{ view.planTitle }}<span>{{ view.planCount }}</span></h4>
          <ul class="qk-ai-fold__plan">
            <li v-for="(step, index) in view.plan" :key="index" :data-done="step.done || undefined" :data-next="step.next || undefined">
              <QuireIcon v-if="step.done" name="check" :size="16" :label="view.done" /><i v-else aria-hidden="true"></i><span dir="auto">{{ step.label }}</span>
            </li>
          </ul>
        </template>
        <h4>{{ view.summary }}</h4>
        <QuireMarkdown class="qk-ai-fold__summary" :content="readableSummary(compaction.summary, locale)" :identity="compaction.id" :locale="locale" status="complete" />
      </div>
    </QuireCollapsible>
    <div v-else class="qk-ai-fold__line">
      <span class="qk-ai-work__line" role="status">
        <QuireShimmer v-if="view.status === 'running'" class="qk-ai-work__text" :text="view.title" />
        <span v-else class="qk-ai-fold__outcome">{{ view.title }}</span>
      </span>
      <span v-if="view.duration" class="qk-ai-work__time">{{ view.duration }}</span>
      <QuireButton v-if="view.status === 'running' && stoppable" class="qk-ai-fold__action" size="xs" variant="soft" @click="$emit('stop')">{{ view.stop }}</QuireButton>
      <QuireButton v-else-if="view.status === 'failed' && retryable" class="qk-ai-fold__action" size="xs" variant="soft" @click="$emit('retry')">{{ view.retry }}</QuireButton>
    </div>
  </section>
</template>
