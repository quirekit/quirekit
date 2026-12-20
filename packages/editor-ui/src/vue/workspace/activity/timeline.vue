<script setup lang="ts">
import { computed, ref, toRef, watch } from "vue";
import { QuireAvatar, QuireButton, QuireSelect, QuireSwitch, QuireTimeline } from "@quirekit/ui/vue";
import { groupActivities, inlineDiff, type ActivityEvent, type ActivityFilter, type ActivityGroup, type InlineDiffPart } from "@quirekit/edit-history";
import { useActivityPages } from "./pages";
import type { EditorUIActivityLabels, EditorUIActivitySource } from "./types";

const props = defineProps<{
  /** Bound document and viewer. */
  source: EditorUIActivitySource;
  /** Translated controls. */
  labels: EditorUIActivityLabels;
  /** Calendar and time locale. */
  locale: string;
  /** Human-readable summary in the host language. */
  describe: (event: ActivityEvent) => string;
  /** Whether the host can reveal the source of an entry. */
  canLocate: boolean;
  /** Optional event family selected by the host. */
  kinds?: readonly string[] | undefined;
  /** Feedback when the original location is no longer available. */
  notice?: { id: string; text: string } | undefined;
}>();
const emit = defineEmits<{ locate: [event: ActivityEvent] }>();
const actor = ref(""), system = ref(true), period = ref<"all" | "week" | "month">("all");
const expanded = ref(new Set<string>()), details = ref(new Set<string>());
const DAY_MS = 86_400_000;
const filter = computed<ActivityFilter>(() => ({
  system: system.value,
  ...(actor.value ? { actors: [actor.value] } : {}),
  ...(props.kinds?.length ? { kinds: props.kinds } : {}),
  ...(period.value === "all" ? {} : { since: new Date(Date.now() - (period.value === "week" ? 7 : 30) * DAY_MS).toISOString() })
}));
watch(() => props.source, () => {
  actor.value = "";
  expanded.value.clear();
  details.value.clear();
});
const { events, actors, cursor, loading, failed, load } = useActivityPages(toRef(props, "source"), filter);
const days = computed(() => groupActivities(events.value));
const periods = computed(() => (["all", "week", "month"] as const).map(value => ({ value, label: props.labels.periods[value] })));
const members = computed(() => [{ value: "", label: props.labels.everyone }, ...[...actors.value].map(([value, label]) => ({ value, label }))]);
const timeFormat = computed(() => new Intl.DateTimeFormat(props.locale, { hour: "2-digit", minute: "2-digit", hour12: false }));
const dayFormat = computed(() => new Intl.DateTimeFormat(props.locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }));

/** @param set - Toggled identities. @param id - Group or event identity. @returns A new set, so the view updates. */
function toggle(set: Set<string>, id: string): Set<string> {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
}
const inline = new WeakMap<ActivityEvent, readonly InlineDiffPart[] | null>();
/**
 * @param event - Event whose details are open.
 * @returns Inline runs, computed once per event; null when a side is missing or was cut at the size limit.
 */
function changes(event: ActivityEvent): readonly InlineDiffPart[] | null {
  if (!inline.has(event)) {
    const content = event.content;
    inline.set(event, content && !content.truncated && content.before !== undefined && content.after !== undefined ? inlineDiff(content.before, content.after) : null);
  }
  return inline.get(event)!;
}
/** @param date - `YYYY-MM-DD`. @returns Localized calendar date. */
const dayLabel = (date: string): string => dayFormat.value.format(new Date(`${date}T00:00:00Z`));
/** @param event - Confirmed event. @returns Localized clock time. */
const timeLabel = (event: ActivityEvent): string => timeFormat.value.format(new Date(event.acceptedAt));
/** @param group - Display group. @returns Timeline item fields. */
const item = (group: ActivityGroup) => ({ key: group.id, title: props.describe(group.lead), time: timeLabel(group.lead), dateTime: group.lead.acceptedAt });
</script>

<template>
  <div class="qk-editor-activity__filters qk-layout-row">
    <QuireSelect v-model="actor" :items="members" :label="labels.member" size="sm" width="auto" />
    <slot name="filters" />
    <QuireSelect v-model="period" :items="periods" :label="labels.period" size="sm" width="auto" />
    <QuireSwitch v-model:checked="system" :label="labels.system" size="sm" />
  </div>
  <slot name="hint" />
  <p v-if="failed" class="qk-editor-activity__note qk-layout-caption" role="alert">{{ labels.failed }} <QuireButton size="xs" variant="ghost" @click="load(!cursor)">{{ labels.retry }}</QuireButton></p>
  <p v-else-if="!loading && !events.length" class="qk-editor-activity__note qk-layout-caption">{{ actors.size ? labels.noMatches ?? labels.empty : labels.empty }}</p>
  <section v-for="day in days" :key="day.date" class="qk-editor-activity__day qk-layout-field">
    <h3 class="qk-editor-activity__date">{{ dayLabel(day.date) }}</h3>
    <QuireTimeline :items="day.groups.map(item)" density="compact" :label="dayLabel(day.date)">
      <template #indicator="{ index }"><QuireAvatar size="xs" :name="day.groups[index]!.actor.name ?? day.groups[index]!.actor.id" :src="day.groups[index]!.actor.avatar" /></template>
      <template #title="{ index }">
        <span class="qk-editor-activity__name">{{ day.groups[index]!.actor.name ?? day.groups[index]!.actor.id }}</span>
        <component :is="canLocate ? QuireButton : 'span'" :layout="canLocate ? 'content' : undefined" :type="canLocate ? 'button' : undefined" class="qk-editor-activity__summary" @click="canLocate && emit('locate', day.groups[index]!.lead)">{{ describe(day.groups[index]!.lead) }}</component>
      </template>
      <template #content="{ index }">
        <template v-for="group in [day.groups[index]!]" :key="group.id">
          <div v-if="group.lead.content && details.has(group.lead.id)" class="qk-editor-activity__detail qk-layout-field-tight">
            <pre v-if="changes(group.lead)" data-side="inline"><span v-for="(part, key) in changes(group.lead)" :key="key" :data-change="part.type">{{ part.text }}</span></pre>
            <template v-else>
              <pre v-if="group.lead.content.before" data-side="before">{{ group.lead.content.before }}</pre>
              <pre v-if="group.lead.content.after" data-side="after">{{ group.lead.content.after }}</pre>
            </template>
          </div>
          <p v-if="notice && group.events.some(event => event.id === notice!.id)" class="qk-editor-activity__note qk-layout-caption" role="status">{{ notice.text }}</p>
          <div class="qk-editor-activity__actions">
            <QuireButton v-if="group.lead.content" size="xs" variant="ghost" @click="details = toggle(details, group.lead.id)">{{ details.has(group.lead.id) ? labels.hideDetail : labels.detail }}</QuireButton>
            <QuireButton v-if="group.events.length > 1" size="xs" variant="ghost" :aria-expanded="expanded.has(group.id)" @click="expanded = toggle(expanded, group.id)">
              {{ expanded.has(group.id) ? labels.collapse : labels.expand(group.events.length - 1) }}
            </QuireButton>
          </div>
          <ol v-if="expanded.has(group.id)" class="qk-editor-activity__nested qk-layout-field-tight">
            <li v-for="event in group.events.slice(1)" :key="event.id">
              <time :datetime="event.acceptedAt">{{ timeLabel(event) }}</time>
              <component :is="canLocate ? QuireButton : 'span'" :layout="canLocate ? 'content' : undefined" :type="canLocate ? 'button' : undefined" class="qk-editor-activity__summary" @click="canLocate && emit('locate', event)">{{ describe(event) }}</component>
            </li>
          </ol>
        </template>
      </template>
    </QuireTimeline>
  </section>
  <QuireButton v-if="cursor" size="sm" variant="ghost" :busy="loading" @click="load(false)">{{ labels.more }}</QuireButton>
</template>
