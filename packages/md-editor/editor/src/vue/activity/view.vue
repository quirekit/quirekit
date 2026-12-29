<script setup lang="ts">
import { computed, ref } from "vue";
import { QuireSegmented } from "@quirekit/ui/vue";
import Timeline from "./timeline.vue";
import Versions from "./versions.vue";
import { mdVersionView } from "../../activity/presentation";
import type { MdActivityViewProps } from "./version-types";
import "./styles.css";
const props = defineProps<MdActivityViewProps>();
const view = computed(() => mdVersionView(props.timeline.locale));
const tab = ref<string | null>("records");
</script>
<template>
  <div class="md-activity-view qk-layout-column">
    <QuireSegmented v-if="props.versions" v-model="tab" :items="view.views" :label="view.text.view" size="sm" equal class="md-activity-view__tabs" />
    <Versions v-if="props.versions && tab === 'versions'" v-bind="props.versions" />
    <Timeline v-else v-bind="props.timeline" />
  </div>
</template>
