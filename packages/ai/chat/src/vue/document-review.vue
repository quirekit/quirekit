<script setup lang="ts">
import { computed } from "vue";
import { QuireButton, QuireChatConfirmation, QuireCollapsible, QuireDiffViewer, QuireSpace, QuireTypography } from "@quirekit/ui/vue";
import type { QuireKitChatConfirmationDecision } from "@quirekit/ui";
import type { QuireDocumentChange } from "@quirekit/ai-runtime";
import type { AiChatImage, AiChatReview, AiChatEditPreviewDecision } from "../types";
import { chatReviewView } from "../transcript/review/presentation";
import type { ReviewOutcome } from "../transcript/review/types";
import ReviewChangeList from "./review-change-list.vue";

const props = defineProps<{
  /** Complete SDK-owned candidate and decision history. */
  readonly review: AiChatReview;
  /** Product language. */
  readonly locale: "zh-CN" | "en";
  /** Shows the raw view and structure differences for developers. */
  readonly diagnostics?: boolean;
  /** Whether listed changes can be shown in the document. */
  readonly locatable?: boolean;
  /** Why the review closed without its usual result, when it did. */
  readonly outcome?: ReviewOutcome | undefined;
  /** Host resolver for the images of changed objects. */
  readonly resolveImage?: ((source: unknown) => Promise<AiChatImage | null>) | undefined;
}>();
const emit = defineEmits<{
  /** User intent; the SDK revalidates before committing. */
  decide: [id: string, decision: AiChatEditPreviewDecision];
  /** Asks the host to show one change in the document. */
  locate: [change: QuireDocumentChange];
  /** Asks for the edit again, based on the current content. */
  redo: [];
}>();
const view = computed(() => chatReviewView(props.review, props.locale, props.diagnostics, props.locatable));
/** Forward a decision without presenting it as a successful commit.
 * @param details - Public confirmation intent.
 */
function decide(details: QuireKitChatConfirmationDecision): void {
  emit("decide", details.requestId, details.decision === "approve" ? "approved" : "rejected");
}
</script>

<template>
  <section class="qk-ai-review" data-ai-edit-preview="true" role="region" :aria-label="view.label">
    <QuireChatConfirmation :request-id="review.preview.id" :state="outcome ? 'expired' : review.state" :state-label="outcome?.label" :title="view.title" :description="outcome?.reason" intent="review" @decide="decide">
      <QuireSpace block orientation="vertical" gap="inline">
        <div v-if="outcome && (outcome.kind === 'stale' || outcome.kind === 'stopped')"><QuireButton size="sm" variant="soft" @click="emit('redo')">{{ view.retry }}</QuireButton></div>
        <div v-else-if="outcome?.kind === 'in-document' && view.firstLocatable"><QuireButton size="sm" variant="soft" @click="emit('locate', view.firstLocatable)">{{ view.show }}</QuireButton></div>
        <template v-if="view.changes.length">
          <QuireCollapsible v-if="view.decided" variant="plain" trigger-variant="text" indicator-placement="inline" :title="view.details">
            <ReviewChangeList :changes="view.changes" :locale="locale" :locatable="locatable" :resolve-image="resolveImage" @locate="emit('locate', $event)" />
          </QuireCollapsible>
          <template v-else>
            <ReviewChangeList :changes="view.first" :locale="locale" :locatable="locatable" :resolve-image="resolveImage" @locate="emit('locate', $event)" />
            <QuireCollapsible v-if="view.rest.length" :key="review.preview.id" variant="plain" trigger-variant="text"
              indicator-placement="inline" lazy-mount :title="view.more">
              <ReviewChangeList :changes="view.rest" :locale="locale" :locatable="locatable" :resolve-image="resolveImage" @locate="emit('locate', $event)" />
            </QuireCollapsible>
          </template>
        </template>
        <template v-else-if="!view.decided">
          <QuireDiffViewer v-if="view.textDiff" :patch="view.textDiff" :label="view.text" :max-height="240" />
          <QuireTypography v-else variant="helper" class="qk-ai-chat__secondary">{{ view.unchanged }}</QuireTypography>
        </template>
        <QuireCollapsible v-if="diagnostics" variant="plain" trigger-variant="text" indicator-placement="inline" :title="view.diagnostics">
          <QuireSpace block orientation="vertical" gap="surfaceCompact">
            <QuireDiffViewer v-if="view.viewDiff" :patch="view.viewDiff" :label="view.view" :max-height="240" />
            <QuireDiffViewer :patch="view.structureDiff" :label="view.structure" :max-height="240" />
          </QuireSpace>
        </QuireCollapsible>
      </QuireSpace>
    </QuireChatConfirmation>
  </section>
</template>
