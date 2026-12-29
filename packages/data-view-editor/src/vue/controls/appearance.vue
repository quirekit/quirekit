<script setup lang="ts">
import { useDataViewMessages } from "../messages";
import { computed } from "vue";
import { QuireMenu, QuireButton, QuireIcon } from "@quirekit/ui/vue";
import type { DataView } from "@quirekit/data-view";
import { changeViewAppearance, viewAppearance } from "../../controls/views";
const t = useDataViewMessages();
/** Authored view appearance exposed through semantic component options. */
interface Props {
  /** Current view. */ readonly view: DataView;
  /** Current write permission. */ readonly readOnly: boolean;
}
const props = defineProps<Props>();
const emit = defineEmits<{change: [view: DataView]}>();
const items = computed(() => viewAppearance(props.view,t.value.en));
/** @param value - Density or board appearance action. */
function change(value: string): void {
  if (!props.readOnly) emit("change", changeViewAppearance(props.view, value));
}
</script>
<template>
  <QuireMenu :items="items" :aria-label="t.viewOptions" @select="change"><template #trigger><QuireButton variant="ghost" :disabled="readOnly"><template #leading><QuireIcon name="slidersHorizontal" /></template>{{ t.appearance }}</QuireButton></template></QuireMenu>
</template>
