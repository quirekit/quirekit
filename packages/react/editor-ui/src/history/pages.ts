import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { VersionStore } from "@quirekit/edit-history";
import { createEditorVersionPages } from "@quirekit/editor-ui/activity";

/**
 * @param versions - Host version store.
 * @param documentId - Bound document identity.
 * @returns The latest immutable result and actions attached to this session.
 */
export function useEditorVersionPages(versions: Pick<VersionStore,"list">, documentId: string) {
  const pages = useMemo(() => createEditorVersionPages(versions, documentId), [versions, documentId]);
  const state = useSyncExternalStore(pages.subscribe, pages.getSnapshot, pages.getSnapshot);
  useEffect(() => { void pages.load(true); return pages.disconnect; }, [pages]);
  return { pages, state };
}
