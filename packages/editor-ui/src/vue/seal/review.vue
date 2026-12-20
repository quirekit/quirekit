<script setup lang="ts">
import { QuireAccordion, QuireDescriptions, QuireEmptyState, QuireIcon, QuireIconButton, QuireTag } from "@quirekit/ui/vue";
import { computed, nextTick, ref } from "vue";
import type { EditorSignatureReviewEntry, EditorSignatureReviewOverview } from "./types";
import "./styles.css";

const props = defineProps<{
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
const cards = computed(() => props.entries.map((entry, index) => ({ value: entry.key, title: entry.title, entry, index })));
const byKey = computed(() => new Map(cards.value.map(card => [card.value, card])));
const currentCard = computed(() => props.active === undefined ? undefined : cards.value[props.active]);
const expanded = computed(() => currentCard.value ? [currentCard.value.value] : []);

/** @param keys - The single expanded signature, or none after collapsing. */
function select(keys: string[]): void {
  emit("select", keys.length ? byKey.value.get(keys[0]!)?.index : undefined);
}

/** @param direction One position backward or forward in the signature list. */
async function step(direction: -1 | 1): Promise<void> {
  const count = props.entries.length;
  const current = props.active ?? (direction > 0 ? -1 : 0);
  const index = (current + direction + count) % count;
  emit("select", index);
  await nextTick();
  list.value?.querySelector('[data-signature-index="' + index + '"]')?.scrollIntoView({ block: "nearest" });
}
</script>

<template>
  <div class="signature-review qk-signature-review qk-layout-column">
    <QuireEmptyState v-if="!entries.length" :title="emptyTitle ?? '文档没有签名'"
      :description="emptyDescription ?? ''" size="sm" />
    <template v-else>
      <section class="qk-signature-review__overview qk-layout-field" aria-label="验签总览">
        <div class="qk-signature-review__toolbar qk-layout-row">
          <QuireTag v-if="overview" :color="overview.color" size="sm">{{ overview.label }}</QuireTag>
          <span class="qk-signature-review__stepper qk-layout-caption">
            <QuireIconButton label="上一个签名" variant="text" size="sm" @click="step(-1)">
              <QuireIcon name="chevronLeft" />
            </QuireIconButton>
            <span aria-live="polite">{{ active === undefined ? '–' : active + 1 }}/{{ entries.length }}</span>
            <QuireIconButton label="下一个签名" variant="text" size="sm" @click="step(1)">
              <QuireIcon name="chevronRight" />
            </QuireIconButton>
          </span>
        </div>
        <p v-if="overview" class="qk-signature-review__text qk-layout-note" role="status">{{ overview.summary }}</p>
      </section>
      <div ref="list" class="qk-signature-review__list">
        <QuireAccordion role="list" :items="cards" :value="expanded" label="签名列表" collapsible lazy-mount unmount-on-exit @value-change="select">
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
                  density="compact" :label="`${currentCard.entry.title}的${group.title}`" />
                <p v-if="group.note" class="qk-signature-review__note">{{ group.note }}</p>
              </section>
            </div>
          </template>
        </QuireAccordion>
      </div>
    </template>
  </div>
</template>
