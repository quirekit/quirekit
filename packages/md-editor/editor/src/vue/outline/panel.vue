<script setup lang="ts">
import { keepOutlineActiveVisible, keepOutlineEditorFocus, nextExpandedBranches } from "../../outline/panel";
import { nextTick, shallowRef, watch } from "vue";
import { QuireEmptyState, QuireTreeView } from "@quirekit/ui/vue";
import type { QuireKitTreeViewExpandedChangeDetails } from "@quirekit/ui";
import type { MdOutlineTree } from "../../outline";
import "./styles.css";

/** Outline panel inputs. */
interface Props {
  /** Nested headings and their branch ids. */
  readonly tree: MdOutlineTree;
  /** Heading that owns the reading line. */
  readonly active: string | undefined;
  /** Accessible outline name. */
  readonly label: string;
  /** Empty-state title shown without headings. */
  readonly empty: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{ /** User chose a heading. */ navigate: [id: string] }>();
const scroller = shallowRef<HTMLElement | null>(null);
const expanded = shallowRef<string[]>([]);
let known: readonly string[] = [];

// New branches open by default; branches the user collapsed stay collapsed across edits.
watch(() => props.tree.branches, branches => {
  expanded.value = nextExpandedBranches(known, expanded.value, branches);
  known = branches;
}, { immediate: true });

// Keep the active row visible inside the panel's own scroll box without moving the page.
watch(() => props.active, async id => {
  await nextTick();
  keepOutlineActiveVisible(scroller.value, id);
});

/** @param details - TreeView expansion change. */
function changeExpanded(details: QuireKitTreeViewExpandedChangeDetails): void { expanded.value = [...details.expandedValue]; }

</script>

<template>
  <div ref="scroller" class="md-outline">
    <QuireTreeView v-if="tree.nodes.length" :label="label" :nodes="tree.nodes" :expanded-value="expanded"
      :selected-value="active ? [active] : []" selection-appearance="text" class="md-outline__tree"
      @pointerdown="keepOutlineEditorFocus" @expanded-change="changeExpanded" @node-activate="emit('navigate', $event.id)" />
    <QuireEmptyState v-else :title="empty" :label="label" :heading-level="3" size="sm" scene="data" />
  </div>
</template>
