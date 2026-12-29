<script setup lang="ts">
import { QuireAccordion, QuireDescriptions, QuireEmptyState, QuireIcon, QuireIconButton, QuireTag } from "@quirekit/ui/vue";
import { computed, nextTick, ref } from "vue";
import type { EditorSignatureReviewEntry, EditorSignatureReviewOverview } from "./types";
import { revealSignatureCard, signatureReviewList, signatureReviewText } from "../../controls/seal/review";
import "./styles.css";

const props = defineProps<{
  /** Language of the built-in labels. Defaults to Chinese. */ locale?: string | undefined;
  /** Signature cards in document order. */
  entries: readonly EditorSignatureReviewEntry[];
  /** Selected card, when the details are expanded. */
  active?: number | undefined;
  /** Document-level result. */
  overview?: EditorSignatureReviewOverview | undefined;
  /** Title shown while results are unavailable. */
  emptyTitle?: string | undefined;
  /** Context for the empty or checking state. */
  emptyDescription?: string | undefined;
}>();
const emit = defineEmits<{
  /** Selects or collapses a signature. The host owns its document location. */
  select: [index: number | undefined];
}>();
const list = ref<HTMLElement>();
const report = computed(() => signatureReviewList(props.entries));
const byKey = computed(() => report.value.byKey);
const currentCard = computed(() => props.active === undefined ? undefined : report.value.cards[props.active]);
const text = computed(() => signatureReviewText(props.locale));

/** @param direction One position backward or forward in the signature list. */
async function step(direction: -1 | 1): Promise<void> {
  const index = report.value.step(props.active, direction);
  if (index === undefined) return;
  emit("select", index);
  await nextTick();
  revealSignatureCard(list.value, index);
}
</script>

<template>
  <div class="signature-review qk-signature-review qk-layout-column">
    <QuireEmptyState v-if="!entries.length" :title="emptyTitle ?? text.empty"
      :description="emptyDescription ?? ''" size="sm" />
    <template v-else>
      <section class="qk-signature-review__overview qk-layout-field" :aria-label="text.overview">
        <div class="qk-signature-review__toolbar qk-layout-row">
          <QuireTag v-if="overview" :color="overview.color" size="sm">{{ overview.label }}</QuireTag>
          <span class="qk-signature-review__stepper qk-layout-caption">
            <QuireIconButton :label="text.previous" variant="text" size="sm" @click="step(-1)">
              <QuireIcon name="chevronLeft" />
            </QuireIconButton>
            <span aria-live="polite">{{ active === undefined ? '–' : active + 1 }}/{{ entries.length }}</span>
            <QuireIconButton :label="text.next" variant="text" size="sm" @click="step(1)">
              <QuireIcon name="chevronRight" />
            </QuireIconButton>
          </span>
        </div>
        <p v-if="overview" class="qk-signature-review__text qk-layout-note" role="status">{{ overview.summary }}</p>
      </section>
      <div ref="list" class="qk-signature-review__list">
        <QuireAccordion role="list" :items="report.cards" :value="report.expanded(active)" :label="text.list" collapsible lazy-mount unmount-on-exit @value-change="emit('select',report.selection($event))">
          <template #trigger="{ item }">
            <span class="qk-signature-review__head" :data-signature-index="byKey.get(item.value)!.index">
              <span class="qk-signature-review__appearance">
                <slot name="appearance" :index="byKey.get(item.value)!.index">
                  <span class="qk-signature-review__icon" aria-hidden="true"><QuireIcon name="fileCheck" /></span>
                </slot>
              </span>
              <span class="qk-signature-review__name" :title="item.title">{{ item.title }}</span>
              <span class="qk-signature-review__meta">
                <QuireTag :color="byKey.get(item.value)!.entry.status.color" size="sm">{{ byKey.get(item.value)!.entry.status.label }}</QuireTag>
                <span class="qk-signature-review__context" :title="byKey.get(item.value)!.entry.subtitle">{{ byKey.get(item.value)!.entry.subtitle }}</span>
              </span>
            </span>
          </template>
          <template #content="{ item }">
            <div v-if="currentCard && currentCard.value === item.value" class="qk-layout-form qk-layout-break">
              <p class="qk-signature-review__conclusion" :data-tone="currentCard.entry.status.color">{{ currentCard.entry.conclusion }}</p>
              <slot name="actions" :index="currentCard.index" />
              <section v-for="(group, groupIndex) in currentCard.entry.groups" :key="group.title" class="qk-signature-review__group qk-layout-field">
                <h3>{{ group.title }}</h3>
                <slot name="before-facts" :index="currentCard.index" :group-index="groupIndex" />
                <QuireDescriptions :items="group.items" :columns="1" orientation="horizontal" label-width="5.5em"
                  density="compact" :label="text.group(currentCard.entry.title,group.title)" />
                <p v-if="group.note" class="qk-signature-review__note">{{ group.note }}</p>
              </section>
            </div>
          </template>
        </QuireAccordion>
      </div>
    </template>
  </div>
</template>
