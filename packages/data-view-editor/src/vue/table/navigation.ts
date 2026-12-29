import { nextTick, watch, onBeforeUnmount } from "vue";
import type { DataRecord } from "@quirekit/data-view";
import { createDataTableNavigation } from "../../controls/table/navigation";

/** @param owner - Mounted table. @param rows - Visible rows. @param fields - Visible columns.
 * @param busy - Awaiting receipt. @param locked - Current permission. @param identity - Document identity.
 * @returns Shared navigation with Vue's render boundary. */
export function useTableNavigation(owner: () => HTMLElement | null, rows: () => readonly DataRecord[], fields: () => readonly string[], busy: () => boolean, locked: () => boolean, identity: () => string) {
  const {navigate,settle,cancel} = createDataTableNavigation(owner,rows,fields,busy,locked,nextTick);
  watch(busy, waiting => { if (!waiting) void settle(); });
  watch(locked, value => { if (value) cancel(); });
  watch(identity, cancel);
  onBeforeUnmount(cancel);
  return navigate;
}
