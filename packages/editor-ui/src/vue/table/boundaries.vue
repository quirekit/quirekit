<script setup lang="ts">
import { projectEditorUITableBoundaries } from "../../controls/table/rail/neighborhood";
import { createEditorUITableInsertionLabel, createEditorUITableResizeLabel } from "./rail/label";
import type {
  QuireMountedTableChromeAnchor,
  QuireMountedTableChromeFragment,
  QuireMountedTableChromeModel
} from "@quirekit/core";
import {
  computed,
  onBeforeUnmount,
  ref, watch
} from "vue";
import type { EditorUILocale, EditorUITableResizeConstraint } from "./types";
import { QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui/vue";
import {
  createEditorUITableInsertionGuideStyle,
  createEditorUITableInsertionStyle,
  createEditorUITableResizeGuideStyle,
  createEditorUITableResizeHandleStyle,
  createEditorUITableResizeHoverGuideStyle
} from "./boundary-geometry";
import { createEditorUITableResizeController } from "./resize-session";
import type {
  EditorUITableInsertionRequest,
  EditorUITableResizeRequest
} from "./types";

/** Inputs rendered by the Table insertion and resize boundary layer. */
interface EditorUITableBoundariesProps {
  /** Optional source-model dimension constraints. */ readonly constrainResize?: EditorUITableResizeConstraint | undefined;
  /** Active page-local Table fragment in workspace scrolling coordinates. */
  readonly fragment: QuireMountedTableChromeFragment;
  /** Unscaled source sizes retained by the mounted table geometry. */
  readonly sizing: QuireMountedTableChromeModel["sizing"];
  /** Exact physical segment under the idle document pointer, if any. */
  readonly pointerResizeId: string | null;
  /** Product locale used by accessible copy and tooltips. */
  readonly locale: EditorUILocale;
  /** Physical owner inherited from the table chrome. */
  readonly teleportTarget: HTMLElement;
  /** Browser document that owns teleported tooltips. */
  readonly ownerDocument: Document;
  /** Classic instance supplying the public Tooltip theme. */
  readonly themeRoot: HTMLElement;
  /** Target/layout generation; changes cancel captured gestures. */
  readonly identity: unknown;
  /** Axis whose current neighborhood is materialized. */
  readonly activeAxis: "row" | "column";
  /** Nearest canonical insertion boundary retained by the active rail. */
  readonly activeBoundaryIndex: number;
  /** Current source row retained for segmented-boundary resolution. */
  readonly activeRowIndex: number;
  /** Current grid column retained for segmented-boundary resolution. */
  readonly activeColumnIndex: number;
}

const props = defineProps<EditorUITableBoundariesProps>();
const emit = defineEmits<{
  /** Requests an atomic insertion at one row or column boundary. */
  insert: [request: EditorUITableInsertionRequest];
  /** Commits one pointer-previewed row height or column width. */
  resize: [request: EditorUITableResizeRequest];
}>();
const resizeController = createEditorUITableResizeController();
const previewedInsertionId = ref<string | null>(null);
const hoveredResizeId = ref<string | null>(null);
const boundaries = computed(() => projectEditorUITableBoundaries(
  props.fragment, props.activeAxis, props.activeRowIndex, props.activeColumnIndex, props.activeBoundaryIndex
));
const activeInsertion = computed(() => boundaries.value.insertion);
const resizeAnchors = computed(() => new Map(props.fragment.resizes.map(anchor => [anchor.id, anchor])));
const activeResize = computed(() => (
  (props.pointerResizeId === null ? null : resizeAnchors.value.get(props.pointerResizeId))
  ?? boundaries.value.resize
));
const previewedInsertion = computed(() => (
  activeInsertion.value?.id === previewedInsertionId.value
    ? activeInsertion.value
    : null
));
const hoveredResize = computed(() => (
  activeResize.value?.id === (props.pointerResizeId ?? hoveredResizeId.value)
    ? activeResize.value
    : null
));

/**
 * Dispatches one insertion boundary after validating its model payload.
 *
 * @param axis - Row or column axis.
 * @param anchor - Mounted insertion boundary.
 */
function insertAt(
  axis: EditorUITableInsertionRequest["axis"],
  anchor: QuireMountedTableChromeAnchor
): void {
  previewedInsertionId.value = null;
  if (anchor.boundaryIndex !== undefined) {
    emit("insert", { axis, boundaryIndex: anchor.boundaryIndex });
  }
}

/**
 * Reveals the passive full-axis preview for one explicit insertion button.
 *
 * @param anchor - Mounted insertion boundary owning the preview.
 */
function showInsertionPreview(anchor: QuireMountedTableChromeAnchor): void {
  previewedInsertionId.value = anchor.id;
}

/**
 * Clears a preview only when the departing control still owns it.
 *
 * @param anchor - Mounted insertion boundary releasing preview ownership.
 */
function hideInsertionPreview(anchor: QuireMountedTableChromeAnchor): void {
  if (previewedInsertionId.value === anchor.id) {
    previewedInsertionId.value = null;
  }
}

/**
 * Reveals a full-axis line from one physically present resize segment.
 *
 * @param anchor - Mounted resize segment owning hover.
 */
function showResizeHover(anchor: QuireMountedTableChromeAnchor): void {
  hoveredResizeId.value = anchor.id;
}

/**
 * Clears the full-axis line when its real resize segment loses hover.
 *
 * @param anchor - Mounted resize segment releasing hover ownership.
 */
function hideResizeHover(anchor: QuireMountedTableChromeAnchor): void {
  if (hoveredResizeId.value === anchor.id) {
    hoveredResizeId.value = null;
  }
}

/**
 * Starts pointer capture for one trailing-edge resize handle.
 *
 * @param event - Initial pointer event.
 * @param anchor - Mounted resize anchor.
 */
function startResize(
  event: PointerEvent,
  anchor: QuireMountedTableChromeAnchor
): void {
  hoveredResizeId.value = null;
  resizeController.start(event, anchor, props.fragment, props.sizing, props.constrainResize);
}

/**
 * Finishes one resize preview and emits its semantic commit request.
 *
 * @param event - Captured pointer release.
 */
function finishResize(event: PointerEvent): void {
  const request = resizeController.finish(event);
  if (request !== null) {
    emit("resize", request);
  }
}

watch(() => props.identity, () => resizeController.cancel());
onBeforeUnmount(() => resizeController.cancel());
</script>

<template>
  <template v-if="activeInsertion">
    <QuireTooltipRoot :open-delay="420" >
        <QuireTooltipTrigger as-child>
        <button
          type="button"
          class="qk-editor-table__boundary-insert"
          :class="`is-${activeAxis}`"
          :style="createEditorUITableInsertionStyle(activeInsertion, fragment)"
          data-table-scroll-position
          :data-table-insert="activeAxis"
          :data-table-boundary="activeInsertion.boundaryIndex"
          :aria-label="createEditorUITableInsertionLabel(locale, activeInsertion)"
          @pointerenter="showInsertionPreview(activeInsertion)"
          @pointerleave="hideInsertionPreview(activeInsertion)"
          @pointerdown.prevent.stop
          @focus="showInsertionPreview(activeInsertion)"
          @blur="hideInsertionPreview(activeInsertion)"
          @click="insertAt(activeAxis, activeInsertion)"
        >
          <span aria-hidden="true" />
        </button>
      </QuireTooltipTrigger>
        <QuireTooltipContent :show-arrow="false" :portal-target="teleportTarget">
      {{ createEditorUITableInsertionLabel(locale, activeInsertion) }}
    </QuireTooltipContent>
      </QuireTooltipRoot>
  </template>

  <div
    v-if="previewedInsertion"
    class="qk-editor-table__insertion-guide"
    :class="previewedInsertion.kind === 'insert-row' ? 'is-row' : 'is-column'"
    :style="createEditorUITableInsertionGuideStyle(
      previewedInsertion,
      fragment
    )"
    data-table-scroll-position
    aria-hidden="true"
    :data-table-insert-guide="previewedInsertion.kind === 'insert-row'
      ? 'row'
      : 'column'"
  />

  <QuireTooltipRoot :open-delay="420" v-if="activeResize">
        <QuireTooltipTrigger as-child>
      <button
        type="button"
        class="qk-editor-table__resize-handle"
        :class="activeResize.kind === 'resize-row' ? 'is-row' : 'is-column'"
        :style="createEditorUITableResizeHandleStyle(activeResize)"
        data-table-scroll-position
        :data-table-resize="activeResize.kind === 'resize-row' ? 'row' : 'column'"
        :data-table-resize-id="activeResize.id"
        :data-table-index="activeResize.rowIndex ?? activeResize.columnIndex"
        :aria-label="createEditorUITableResizeLabel(locale, activeResize)"
        tabindex="-1"
        @pointerenter="showResizeHover(activeResize)"
        @pointerleave="hideResizeHover(activeResize)"
        @pointerdown.prevent.stop="startResize($event, activeResize)"
        @pointermove.prevent="resizeController.update($event)"
        @pointerup.prevent.stop="finishResize"
        @pointercancel="resizeController.cancel($event)"
        @lostpointercapture="resizeController.cancel($event)"
        @click.prevent.stop
      />
    </QuireTooltipTrigger>
        <QuireTooltipContent :show-arrow="false" :portal-target="teleportTarget">
    {{ createEditorUITableResizeLabel(locale, activeResize) }}
  </QuireTooltipContent>
      </QuireTooltipRoot>

  <div
    v-if="hoveredResize && !resizeController.preview.value"
    class="qk-editor-table__resize-hover-guide"
    :class="hoveredResize.kind === 'resize-row' ? 'is-row' : 'is-column'"
    :style="createEditorUITableResizeHoverGuideStyle(
      hoveredResize,
      fragment
    )"
    data-table-scroll-position
    aria-hidden="true"
    :data-table-resize-hover-guide="hoveredResize.kind === 'resize-row'
      ? 'row'
      : 'column'"
  />

  <div
    v-if="resizeController.preview.value"
    class="qk-editor-table__resize-guide"
    :class="`is-${resizeController.preview.value.axis}`"
    :style="createEditorUITableResizeGuideStyle(
      resizeController.preview.value
    )"
    data-table-scroll-position
    aria-hidden="true"
    data-table-resize-guide
  />
</template>
