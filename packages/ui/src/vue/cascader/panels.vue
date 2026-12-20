<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { cascaderList, showLastCascaderLevel } from '../../components/cascader/scroll';
import type { QuireKitTreeNode } from '../../components/tree-view';
import QuireIcon from '../icon/icon.vue';
import { useQuireKitMessages } from '../locale-provider/context';
import CascaderLevel from './level.vue';

/** Adjacent level columns, or the deepest level alone on phones. */
interface Props {
  /** Field accessible name. */
  readonly label: string;
  /** Prepared hierarchy with disabled ancestry. */
  readonly nodes: readonly QuireKitTreeNode[];
  /** Sibling lists along the browsed path. */
  readonly levels: readonly (readonly QuireKitTreeNode[])[];
  /** Last committed terminal id. */
  readonly selected?: string | undefined;
  /** Whether pointer hover previews branches. */
  readonly expandTrigger: 'hover' | 'click';
  /** Show only the deepest level with a return action. */
  readonly single: boolean;
}
const props = defineProps<Props>();
const browsing = defineModel<string[]>({ required: true });
const emit = defineEmits<{ /** Commits a terminal node only. */ choose: [id: string] }>();
const text = useQuireKitMessages('cascader');
const root = ref<HTMLElement>();
/** Branch just left in the one-level view, still marked after returning. */
const left = ref<string>();
let pending: ReturnType<typeof setTimeout> | undefined;
let pendingKey = '';
const visible = computed(() => props.levels.map((nodes, level) => ({ nodes, level })).slice(props.single ? -1 : 0));
const branch = computed(() => props.single && props.levels.length > 1
  ? props.levels[props.levels.length - 2]!.find(node => node.id === browsing.value[props.levels.length - 2]) : undefined);
/** Cancels a pending sibling preview without closing the open column. */
function cancelHover(): void { clearTimeout(pending); pending = undefined; pendingKey = ''; }
onBeforeUnmount(cancelHover);
onMounted(() => showLastCascaderLevel(root.value));
watch(() => props.levels.length, () => showLastCascaderLevel(root.value), { flush: 'post' });
/** @param level - Parent level. @param id - Branch or leaf being previewed. */
function preview(level: number, id: string): void {
  if (!props.levels[level]?.some(node => node.id === id && !node.disabled)) return;
  left.value = undefined;
  browsing.value = [...browsing.value.slice(0, level), id];
}
/** @param level - Parent level. @param id - Pointer candidate, distinct from selection. */
function hover(level: number, id: string): void {
  if (props.single || props.expandTrigger !== 'hover') return;
  if (browsing.value[level] === id) { cancelHover(); return; }
  if (pendingKey === `${level}:${id}`) return;
  cancelHover(); pendingKey = `${level}:${id}`;
  pending = setTimeout(() => { preview(level, id); cancelHover(); }, 140);
}
/** @param level - Activated level. @param id - Click or keyboard candidate. */
function select(level: number, id: string): void {
  cancelHover();
  const node = props.levels[level]?.find(node => node.id === id && !node.disabled);
  preview(level, id);
  if (node && !node.children?.length && !node.childrenCount) emit('choose', id);
  // The activated list leaves the one-level view, so focus follows into its replacement.
  else if (props.single) void focusLevel(level + 1);
}
/** @param level - Depth that receives focus after the browsed path renders. */
async function focusLevel(level: number): Promise<void> {
  await nextTick(); await nextTick();
  cascaderList(root.value, level)?.focus({ preventScroll: true });
}
/** @param level - Current depth whose branch closes. */
function back(level: number): void {
  if (level < 1) return;
  cancelHover();
  if (props.single) left.value = browsing.value[level - 1];
  else cascaderList(root.value, level - 1)?.focus({ preventScroll: true });
  browsing.value = browsing.value.slice(0, level - 1);
  if (props.single) void focusLevel(level - 1);
}
/** Moves focus across levels without turning branch exploration into selection.
 * @param event - Keyboard event from a level.
 * @param level - Current depth.
 */
function navigate(event: KeyboardEvent, level: number): void {
  const list = event.target as HTMLElement;
  if (list.getAttribute('role') !== 'listbox') return;
  const rtl = getComputedStyle(list).direction === 'rtl';
  const forward = event.key === (rtl ? 'ArrowLeft' : 'ArrowRight');
  const backward = event.key === (rtl ? 'ArrowRight' : 'ArrowLeft');
  if (!forward && !backward) return;
  event.preventDefault(); event.stopPropagation(); cancelHover();
  if (backward) { back(level); return; }
  const candidate = list.ownerDocument.getElementById(list.getAttribute('aria-activedescendant') ?? '')?.dataset.value;
  const node = props.levels[level]?.find(node => node.id === candidate && !node.disabled);
  if (!node?.children?.length) return;
  preview(level, node.id);
  void focusLevel(level + 1);
}
</script>

<template>
  <button v-if="branch" type="button" class="qk-cascader__back" :aria-label="text.back(branch.label)" @click="back(levels.length - 1)">
    <QuireIcon name="chevronLeft" :size="16" class="qk-cascader__back-icon" /><span class="qk-cascader__label">{{ branch.label }}</span>
  </button>
  <div ref="root" class="qk-cascader__columns">
    <CascaderLevel v-for="{ nodes: siblings, level } in visible" :key="`${level}:${level ? browsing[level - 1] : ''}`"
      :nodes="siblings" :level="level" :label="label" :active="browsing[level] ?? left" :selected="selected"
      @hover="hover(level, $event)" @enter="cancelHover" @leave="cancelHover" @select="select(level, $event)" @navigate="navigate($event, level)" />
  </div>
</template>
