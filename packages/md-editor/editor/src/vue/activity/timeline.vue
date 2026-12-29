<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { editorActivitySource } from "@quirekit/editor-ui/activity";
import { EditorUIActivityTimeline } from "@quirekit/editor-ui/vue/workspace";
import type { ActivityEvent } from "@quirekit/edit-history";
import { describeActivity } from "./describe";
import { activityLabels } from "./labels";
import type { MdActivityTimelineProps } from "./types";
import "./styles.css";
const props = defineProps<MdActivityTimelineProps>();
const text = computed(() => activityLabels[props.locale]);
const notice = ref<{ id: string; status: "approximate" | "deleted" | "unavailable" }>();
const source = computed(() => editorActivitySource(props.store, props.documentId, props.viewer));
watch(source, () => { notice.value = undefined; });

/** @param event - Event to show in the document. */
function locate(event: ActivityEvent): void {
  if (!props.locate) return;
  const location = props.locate(event);
  notice.value = location.status === "exact" ? undefined : { id: event.id, status: location.status };
  if ("range" in location) props.reveal?.(location.range);
}
</script>

<template>
  <div class="md-activity qk-layout-section" data-md-activity>
    <EditorUIActivityTimeline :source="source" :labels="text" :locale="locale" :can-locate="!!props.locate"
      :describe="event => describeActivity(event, locale)" @locate="locate"
      :notice="notice && { id: notice.id, text: text.location[notice.status] }">
      <template #hint>
        <p v-if="local" class="md-activity__note qk-layout-caption">{{ text.local }}</p>
      </template>
    </EditorUIActivityTimeline>
  </div>
</template>
