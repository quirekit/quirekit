<script setup lang="ts">
import { useDataViewMessages } from "../messages";
import { computed } from "vue";
import { dataRecordActions, dataRecordOperation } from "../../controls/records";
import { QuireMenu, QuireIconButton, QuireIcon } from "@quirekit/ui/vue";
import type { QuireKitControlSize } from "@quirekit/ui";
import type { DataOperation, DataRecord } from "@quirekit/data-view";
const t = useDataViewMessages();
/** One record's reversible actions, independent from its query position. */
interface Props {
  /** Current complete record. */ readonly record: DataRecord;
  /** Human-readable primary value. */ readonly title: string;
  /** Host acknowledgement in progress. */ readonly disabled?: boolean;
  /** Same size as the cells in the owning row. */ readonly size?: QuireKitControlSize;
}
const props = withDefaults(defineProps<Props>(), {size: "xs"});
const emit = defineEmits<{apply: [operations: readonly DataOperation[]]}>();
const items = computed(() => dataRecordActions(t.value.en));
/** @param action - Action selected through the accessible menu. */
function select(action: string): void {
  if (props.disabled) return;
  const operation = dataRecordOperation(action,props.record);
  if (operation) emit("apply",[operation]);
}
</script>
<template>
  <QuireMenu :items="items" :aria-label="t.recordActionsFor + (title || t.untitled)" @select="select"><template #trigger><QuireIconButton :label="t.recordActionsFor + (title || t.untitled)" :data-dv-record-id="record.id" :disabled="disabled" variant="ghost" :size="size"><QuireIcon name="moreHorizontal" /></QuireIconButton></template></QuireMenu>
</template>
