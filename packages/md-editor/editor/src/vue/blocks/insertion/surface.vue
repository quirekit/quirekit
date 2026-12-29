<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue";
import { QuireIconButton, QuireIcon, QuireMenu, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui/vue";
import type { SourceInsertionControls } from "@quirekit/msfe-core";
import type { MdEditorLocale } from "../../types";
import { useMdDocumentLayer, useMdOverlayTarget } from "../../overlays/context";
import { chooseMdEntry, mdEmptyEntry, mdEntryLabels } from "../../../workspace/blocks/entry";
import { blockLabels } from "../labels";
import type { MdBlockInsertionRequest, MdBlockInsertionTarget } from "./types";
import InsertList from "./list.vue";
import MobileInsertion from "../../mobile/insertion.vue";
import { useNarrowToolbar } from "../../toolbar/presentation";
import type { MdMentionSource } from "../../../commands/types";
import "./styles.css";
const props = defineProps<{
  /** Current admitted empty source line. */ controls: SourceInsertionControls;
  /** Host-owned menu visibility. */ open: boolean;
  /** Product language. */ locale: MdEditorLocale;
  /** Installed contact capability. */ mentions: boolean;
  /** Actual optional contacts for the mobile parameter page. */ mentionSource?: MdMentionSource | undefined;
}>();
const emit = defineEmits<{
  /** Pin or dismiss this line's insertion menu. */ "update:open": [open: boolean];
  /** Parameterized feature intent, without creating placeholder source. */ insert: [request: MdBlockInsertionRequest];
}>();
const mobile = ref(false), entry = shallowRef<HTMLElement | null>(null), narrow = useNarrowToolbar(() => props.controls.editor);
watch(() => props.open, open => { if (open) mobile.value = narrow.value; }, { immediate: true, flush: "sync" });
const portal = useMdOverlayTarget(), error = ref("");
const labels = computed(() => mdEntryLabels(props.locale));
const target = computed<MdBlockInsertionTarget>(() => ({ controls: props.controls, side: "at" }));
const layer = useMdDocumentLayer();
const geometry = computed(() => mdEmptyEntry(props.controls,layer.value));
/** @param open - Shared menu lifecycle; source is unchanged until selecting a capability. */
function menu(open: boolean): void {
  props.controls.pin(open); emit("update:open", open); error.value = "";
  if (!open && !mobile.value) props.controls.focus();
}
/** @param value - Installed insertion identity from the common catalog. */
function insert(value: string): void {
  const action = chooseMdEntry(target.value,props.locale,value);
  if (action === "conflict") { error.value = blockLabels(props.locale).stale; return; }
  if (action !== "close") emit("insert",action);
  menu(false);
}
</script>
<template>
  <div ref="entry" class="md-empty-insert" data-md-empty-insert data-qk-not-prose :style="geometry.style">
    <QuireTooltipRoot :disabled="open" placement="top"><QuireTooltipTrigger as-child>
      <QuireIconButton :label="labels.button" size="xs" color="neutral" variant="outline" :aria-expanded="open" :aria-haspopup="narrow ? 'dialog' : 'menu'"
        class="md-empty-insert__button" :style="geometry.button" @pointerdown.prevent @click="menu(!open)"><QuireIcon name="plus" :size="16" /></QuireIconButton>
    </QuireTooltipTrigger><QuireTooltipContent :content="labels.menu" /></QuireTooltipRoot>
    <QuireMenu v-if="open && !mobile" :portal-target="portal ?? 'body'" :open="true" :anchor-point="geometry.point"
      placement="bottom-start" width="224px" :aria-label="labels.menu" initial-focus="menu" :close-on-select="false" :lang="locale" @update:open="!$event && menu(false)">
      <InsertList :target="target" :locale="locale" :mentions="mentions" @select="insert" />
      <p v-if="error" role="status" class="m-0 p-qk-inline qk-type-helper text-qk-text-secondary">{{ error }}</p>
    </QuireMenu>
  </div>
  <MobileInsertion v-if="mobile" :editor="controls.editor" :state="controls.editor.state" :locale="locale" :open="open" :target="target" :anchor-el="() => entry" :mentions="mentionSource" @update:open="menu" @insert="emit('insert', $event)" />
</template>
