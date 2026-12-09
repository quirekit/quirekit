<script setup lang="ts">
import { QuireDescriptions, QuireEmptyState, QuireIcon, QuireIconButton, QuireTag } from "@quirekit/ui/vue";
import { nextTick, ref } from "vue";
import type { EditorSignatureReviewEntry, EditorSignatureReviewOverview } from "./types";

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
const list = ref<HTMLOListElement>();

/** @param direction One position backward or forward in the signature list. */
async function step(direction: -1 | 1): Promise<void> {
  const count = props.entries.length;
  const current = props.active ?? (direction > 0 ? -1 : 0);
  const index = (current + direction + count) % count;
  emit("select", index);
  await nextTick();
  list.value?.children[index]?.firstElementChild?.scrollIntoView({ block: "nearest" });
}
</script>

<template>
  <div class="signature-review">
    <QuireEmptyState v-if="!entries.length" :title="emptyTitle ?? '文档没有签名'"
      :description="emptyDescription ?? ''" size="sm" />
    <template v-else>
      <section class="signature-review__overview" aria-label="验签总览">
        <div class="signature-review__toolbar">
          <QuireTag v-if="overview" :color="overview.color" size="sm">{{ overview.label }}</QuireTag>
          <span class="signature-review__stepper">
            <QuireIconButton label="上一个签名" variant="text" size="sm" @click="step(-1)">
              <QuireIcon name="chevronLeft" />
            </QuireIconButton>
            <span aria-live="polite">{{ active === undefined ? '–' : active + 1 }}/{{ entries.length }}</span>
            <QuireIconButton label="下一个签名" variant="text" size="sm" @click="step(1)">
              <QuireIcon name="chevronRight" />
            </QuireIconButton>
          </span>
        </div>
        <p v-if="overview" class="signature-review__text" role="status">{{ overview.summary }}</p>
      </section>
      <ol ref="list" class="signature-review__list" aria-label="签名列表" tabindex="0">
        <li v-for="(entry, index) in entries" :key="entry.key" class="signature-review__card" :data-open="active === index || undefined">
          <button type="button" class="signature-review__head" :aria-expanded="active === index"
            @click="emit('select', active === index ? undefined : index)">
            <span class="signature-review__appearance">
              <slot name="appearance" :index="index">
                <span class="signature-review__icon" aria-hidden="true"><QuireIcon name="fileCheck" /></span>
              </slot>
            </span>
            <span class="signature-review__name" :title="entry.title">{{ entry.title }}</span>
            <span class="signature-review__meta">
              <QuireTag :color="entry.status.color" size="sm">{{ entry.status.label }}</QuireTag>
              <span class="signature-review__context" :title="entry.subtitle">{{ entry.subtitle }}</span>
            </span>
            <QuireIcon :name="active === index ? 'chevronUp' : 'chevronDown'" class="signature-review__chevron" />
          </button>
          <div v-if="active === index" class="signature-review__details">
            <p class="signature-review__conclusion" :data-tone="entry.status.color">{{ entry.conclusion }}</p>
            <slot name="actions" :index="index" />
            <section v-for="(group, groupIndex) in entry.groups" :key="group.title" class="signature-review__group">
              <h3>{{ group.title }}</h3>
              <slot name="before-facts" :index="index" :group-index="groupIndex" />
              <QuireDescriptions :items="group.items" :columns="1" orientation="horizontal" label-width="5.5em"
                density="compact" :label="`${entry.title}的${group.title}`" />
              <p v-if="group.note" class="signature-review__note">{{ group.note }}</p>
            </section>
          </div>
        </li>
      </ol>
    </template>
  </div>
</template>

<style scoped>
.signature-review {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 10px;
}
.signature-review__overview, .signature-review__card {
  border: 1px solid var(--qk-color-border-subtle);
  border-radius: var(--qk-radius-control);
  background: var(--qk-color-surface-page);
}
.signature-review__overview { display: grid; gap: 6px; flex: none; padding: 10px; }
.signature-review__toolbar { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.signature-review__stepper {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-inline-start: auto;
  color: var(--qk-color-text-secondary);
  font-size: 12px;
}
.signature-review__text { margin: 0; color: var(--qk-color-text-secondary); font-size: 12px; line-height: 1.6; }
.signature-review__list {
  display: grid;
  grid-auto-rows: max-content;
  align-content: start;
  gap: 8px;
  min-height: 0;
  margin: 0;
  padding: 0;
  overflow: auto;
  overscroll-behavior-y: contain;
  list-style: none;
}
.signature-review__list:focus-visible { outline: 2px solid var(--qk-color-action-primary); outline-offset: -2px; }
.signature-review__card { min-width: 0; overflow: hidden; }
.signature-review__card[data-open] { border-color: var(--qk-color-border-default); }
.signature-review__head {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: "appearance name chevron" "appearance meta meta";
  align-items: center;
  gap: 4px 8px;
  width: 100%;
  padding: 8px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.signature-review__head:hover { background: var(--qk-color-surface-hover); }
.signature-review__head:focus-visible { outline: 2px solid var(--qk-color-action-primary); outline-offset: -2px; }
.signature-review__icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  flex: none;
  border: 1px solid var(--qk-color-border-subtle);
  border-radius: var(--qk-radius-control);
  background: var(--qk-color-surface-subtle);
  color: var(--qk-color-text-secondary);
}
.signature-review__appearance { grid-area: appearance; }
.signature-review__meta { grid-area: meta; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; min-width: 0; }
.signature-review__name, .signature-review__context { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.signature-review__name { grid-area: name; font-size: 13px; font-weight: 600; }
.signature-review__context, .signature-review__chevron { color: var(--qk-color-text-secondary); }
.signature-review__context { flex: 1 1 8ch; min-width: 0; font-size: 12px; }
.signature-review__chevron { grid-area: chevron; }
.signature-review__details {
  display: grid;
  gap: 12px;
  padding: 8px 10px 12px;
  border-top: 1px solid var(--qk-color-border-subtle);
  overflow-wrap: anywhere;
}
.signature-review__conclusion { margin: 0; font-size: 12px; line-height: 1.7; }
.signature-review__conclusion[data-tone="danger"] { color: var(--qk-color-danger-text); }
.signature-review__group { display: grid; min-width: 0; gap: 6px; }
.signature-review__group h3 { margin: 0; font-size: 12px; font-weight: 600; }
.signature-review__note {
  margin: 0;
  padding: 6px 8px;
  border-radius: var(--qk-radius-control);
  background: var(--qk-color-surface-subtle);
  color: var(--qk-color-text-secondary);
  font-size: 11px;
  line-height: 1.6;
}
</style>
