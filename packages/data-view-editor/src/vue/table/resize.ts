import { onBeforeUnmount, shallowRef, watch } from "vue";
import type { DataSet, DataTableView } from "@quirekit/data-view";
import { createDataColumnResize } from "../../controls/table/resize";
import type { ColumnWidthPreview } from "../../controls/table/types";

/** @param view - Current projection. @param locked - Interaction policy.
 * @param commit - Exact width mutation. @param source - Canonical dataset invalidating a gesture.
 * @returns Width previews and shared separator bindings. */
export function useColumnResize(view: () => DataTableView, locked: () => boolean, commit: (view: DataTableView) => void, source: () => DataSet) {
  const preview = shallowRef<ColumnWidthPreview | null>(null);
  const {start,key,cancel} = createDataColumnResize(view,locked,commit,value => preview.value = value);
  watch(() => [view(), locked(), source()], cancel);
  onBeforeUnmount(cancel);
  return {preview,start,key};
}
