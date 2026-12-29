<script setup lang="ts">
import { computed, ref, toRef, watch } from "vue";
import { QuireAvatar, QuireButton, QuireSelect, QuireSwitch, QuireTimeline } from "@quirekit/ui/vue";
import { groupActivities, type ActivityEvent } from "@quirekit/edit-history";
import { useActivityPages } from "./pages";
import type { EditorUIActivityLabels, EditorUIActivitySource } from "../../../activity/types";
import { editorActivityChanges as changes, editorActivityChoices, editorActivityFilter, editorActivityFormat,
  toggleActivity as toggle } from "../../../activity/view";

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
const filter = computed(() => editorActivityFilter(actor.value, system.value, period.value, props.kinds));
watch(() => props.source, () => {
  actor.value = "";
  expanded.value.clear();
  details.value.clear();
});
const { events, actors, cursor, loading, failed, load } = useActivityPages(toRef(props, "source"), filter);
const days = computed(() => groupActivities(events.value));
const choices = computed(() => editorActivityChoices(actors.value, props.labels));
const format = computed(() => editorActivityFormat(props.locale));
</script>

<template>
  <div class="qk-editor-activity__filters qk-layout-row">
    <QuireSelect v-model="actor" :items="choices.members" :label="labels.member" size="sm" width="auto" />
    <slot name="filters" />
    <QuireSelect v-model="period" :items="choices.periods" :label="labels.period" size="sm" width="auto" />
    <QuireSwitch v-model:checked="system" :label="labels.system" size="sm" />
  </div>
  <slot name="hint" />
  <p v-if="failed" class="qk-editor-activity__note qk-layout-caption" role="alert">{{ labels.failed }} <QuireButton size="xs" variant="ghost" @click="load(!cursor)">{{ labels.retry }}</QuireButton></p>
  <p v-else-if="!loading && !events.length" class="qk-editor-activity__note qk-layout-caption">{{ actors.size ? labels.noMatches ?? labels.empty : labels.empty }}</p>
  <section v-for="day in days" :key="day.date" class="qk-editor-activity__day qk-layout-field">
    <h3 class="qk-editor-activity__date">{{ format.dayLabel(day.date) }}</h3>
    <QuireTimeline :items="day.groups.map(group => format.item(group, describe))" density="compact" :label="format.dayLabel(day.date)">
      <template #indicator="{ index }"><QuireAvatar size="xs" :name="day.groups[index]!.actor.name ?? day.groups[index]!.actor.id" :src="day.groups[index]!.actor.avatar" /></template>
      <template #title="{ index, item }">
        <span class="qk-editor-activity__name">{{ day.groups[index]!.actor.name ?? day.groups[index]!.actor.id }}</span>
        <component :is="canLocate ? QuireButton : 'span'" :layout="canLocate ? 'content' : undefined" :type="canLocate ? 'button' : undefined" class="qk-editor-activity__summary" @click="canLocate && emit('locate', day.groups[index]!.lead)">{{ item.title }}</component>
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
              <time :datetime="event.acceptedAt">{{ format.timeLabel(event) }}</time>
              <component :is="canLocate ? QuireButton : 'span'" :layout="canLocate ? 'content' : undefined" :type="canLocate ? 'button' : undefined" class="qk-editor-activity__summary" @click="canLocate && emit('locate', event)">{{ describe(event) }}</component>
            </li>
          </ol>
        </template>
      </template>
    </QuireTimeline>
  </section>
  <QuireButton v-if="cursor" size="sm" variant="ghost" :busy="loading" @click="load(false)">{{ labels.more }}</QuireButton>
</template>
