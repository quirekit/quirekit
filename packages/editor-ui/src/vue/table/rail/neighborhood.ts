import { editorUITablePointerNeighbor, editorUITableKeyboardNeighbor } from "../../../controls/table/rail/neighborhood";
import type { QuireMountedTableChromeFragment } from "@quirekit/core";
import {
  computed,
  nextTick,
  ref,
  watch
} from "vue";
import type { EditorUITableAxis } from "../types";

/**
 * Owns the one materialized Table rail neighborhood.
 *
 * The mounted View remains the sole geometry authority. This projection only
 * chooses one existing row or column anchor for pointer and keyboard access.
 *
 * @param fragment - Reads the current View-projected Table fragment.
 * @param rowIndex - Reads the caret's source row index.
 * @param columnIndex - Reads the caret's grid column index.
 * @param teleportTarget - Reads the workspace that owns the materialized bar.
 * @returns Reactive current-axis anchors and constant-size interaction handlers.
 */
export function useEditorUITableRailNeighborhood(
  fragment: () => QuireMountedTableChromeFragment,
  rowIndex: () => number,
  columnIndex: () => number,
  teleportTarget: () => HTMLElement
) {
  const activeAxis = ref<EditorUITableAxis>("row");
  const activeRowIndex = ref(rowIndex());
  const activeColumnIndex = ref(columnIndex());
  const activeBoundaryIndex = ref(rowIndex() + 1);
  const activeRow = computed(() => fragment().rows.find(
    anchor => anchor.rowIndex === activeRowIndex.value
  ) ?? fragment().rows[0]);
  const activeColumn = computed(() => fragment().columns.find(
    anchor => anchor.columnIndex === activeColumnIndex.value
  ) ?? fragment().columns[0]);

  watch([rowIndex, columnIndex], ([nextRowIndex, nextColumnIndex]) => {
    activeRowIndex.value = nextRowIndex;
    activeColumnIndex.value = nextColumnIndex;
    activeBoundaryIndex.value = activeAxis.value === "row"
      ? nextRowIndex + 1
      : nextColumnIndex + 1;
  });

  /**
   * Projects a rail pointer onto one existing canonical axis anchor.
   *
   * @param event - Hover or completed click on a visible rail.
   * @param axis - Row or column rail receiving the movement.
   * @returns Matched track, or undefined outside a selectable rail.
   */
  function activateRailNeighbor(
    event: MouseEvent,
    axis: EditorUITableAxis
  ): number | undefined {
    const rail = event.currentTarget as HTMLElement | null;
    if (!rail || event.buttons !== 0) return;
    const next = editorUITablePointerNeighbor(fragment(), axis, rail.getBoundingClientRect(), event);
    if (!next) return;
    activeAxis.value = axis;
    activeBoundaryIndex.value = next.boundaryIndex;
    if (axis === "row") activeRowIndex.value = next.index;
    else activeColumnIndex.value = next.index;
    return next.index;
  }

  /**
   * Advances the single roving handle through canonical adjacent anchors.
   *
   * @param event - Keyboard event from the active handle.
   * @param axis - Axis owned by the materialized handle.
   */
  async function moveRovingHandle(
    event: KeyboardEvent,
    axis: EditorUITableAxis
  ): Promise<void> {
    const index = axis === "row" ? activeRowIndex.value : activeColumnIndex.value;
    const nextIndex = editorUITableKeyboardNeighbor(fragment(), axis, index, event.key);
    if (nextIndex === undefined) return;
    event.preventDefault();
    activeAxis.value = axis;
    activeBoundaryIndex.value = nextIndex + 1;
    if (axis === "row") activeRowIndex.value = nextIndex;
    else activeColumnIndex.value = nextIndex;
    await nextTick();
    teleportTarget().querySelector<HTMLElement>(
      `[data-table-bar="${axis}"][data-table-${axis}="${nextIndex}"]`
    )?.focus();
  }

  return {
    activeAxis,
    activeBoundaryIndex,
    activeColumn,
    activeColumnIndex,
    activeRow,
    activeRowIndex,
    activateRailNeighbor,
    moveRovingHandle
  };
}
