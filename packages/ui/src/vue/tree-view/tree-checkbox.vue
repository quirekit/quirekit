<script setup lang="ts">
import { computed } from 'vue';
import CheckboxMark from '../checkbox/mark.vue';
import type { QuireKitCheckboxState } from '../../components/checkbox';
import { treeCheckDisabled } from '../../components/tree-view/checks';
import { TreeView, type TreeCollection } from '@ark-ui/vue/tree-view';
import type { QuireKitTreeNode } from '../../components/tree-view';

/** Internal checkbox adaptation for upstream disabled-subtree semantics. */
interface Props {
  /** Ark owns both the leaf and cascading branch state. */
  readonly checked: QuireKitCheckboxState;
  /** Current tree node. */
  readonly node: QuireKitTreeNode;
  /** Same collection used by the owning Ark tree. */
  readonly collection: TreeCollection<QuireKitTreeNode>;
}
const props = defineProps<Props>();
const unavailable = computed(() => treeCheckDisabled(props.collection, props.node));
</script>

<template>
  <TreeView.NodeCheckbox class="qk-tree-view__checkbox" :aria-label="node.label"
    :aria-disabled="unavailable || undefined" :data-disabled="unavailable ? '' : undefined"
    @click.capture="unavailable && $event.preventDefault()">
    <CheckboxMark :checked="checked" size="sm" :data-disabled="unavailable ? '' : undefined" />
    <slot />
  </TreeView.NodeCheckbox>
</template>
