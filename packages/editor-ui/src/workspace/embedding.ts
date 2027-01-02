import type { QuireKitMenuEntry } from "@quirekit/ui/shared";
import type { EditorEmbeddingOption, ResolvedEditorEmbedding } from "./types";

/** Value of the entry that marks where the editor's own commands go among the host's `fileItems`. */
export const editorFileItemsSlot = "editor-items";

/** File commands a surrounding document platform takes over, by editor. */
export const editorHostFileItems = {
  pdf: ["open", "save", "saveAs", "language"],
  ofd: ["new", "import-ofd", "import-word", "import-pdf", "templates", "save", "save-as", "new-template", "language"],
  sheet: ["new", "open", "view-xlsx", "save", "language"],
  classic: ["open", "templates", "save", "saveAs"]
} as const;

/**
 * @param option - Embedding setting supplied by the host.
 * @returns Header parts to render. A standalone editor renders all of them.
 */
export function resolveEditorEmbedding(option: EditorEmbeddingOption | undefined): ResolvedEditorEmbedding {
  const detail = typeof option === "object" ? option : {};
  const embedded = !!option;
  return {
    embedded,
    header: detail.header !== false,
    fileMenu: detail.fileMenu !== false,
    hiddenFileItems: detail.hiddenFileItems ?? [],
    fileItems: detail.fileItems,
    onFileSelect: detail.onFileSelect,
    start: detail.start,
    end: detail.end
  };
}

/**
 * Leaves commands out of the menu data, so neither the pointer nor the keyboard can reach them.
 * @param items - Complete file menu.
 * @param embedding - Resolved embedding setting.
 * @param owned - Commands taken over by any embedding host.
 * @returns Remaining entries without empty submenus or stray separators.
 */
export function embeddedFileMenu(items: readonly QuireKitMenuEntry[], embedding: ResolvedEditorEmbedding,
  owned: readonly string[] = []): readonly QuireKitMenuEntry[] {
  if (!embedding.embedded) return items;
  return omitEntries(items, new Set([...owned, ...embedding.hiddenFileItems]));
}

/**
 * @param items - The editor's File menu after embedding rules.
 * @param host - Embedding setting that may add commands.
 * @returns One menu holding the host's and the editor's commands.
 */
export function joinHostFileItems(items: readonly QuireKitMenuEntry[],
  host: Pick<ResolvedEditorEmbedding, "fileItems"> | undefined): readonly QuireKitMenuEntry[] {
  const added = host?.fileItems?.() ?? [];
  if (!added.length) return items;
  const own = omitEntries(items, fileValues(added));
  const slot = added.findIndex(item => item.value === editorFileItemsSlot);
  const at = slot < 0 ? added.length : slot;
  return omitEntries([
    ...added.slice(0, at),
    { value: "editor-items-start", label: "", kind: "separator" },
    ...own,
    { value: "editor-items-end", label: "", kind: "separator" },
    ...added.slice(at + 1)
  ], new Set());
}

/**
 * @param value - Chosen File menu entry.
 * @param host - Embedding setting that may own it.
 * @returns Whether the entry belonged to the host, which has then handled it.
 */
export function selectHostFileItem(value: string,
  host: Pick<ResolvedEditorEmbedding, "fileItems" | "onFileSelect"> | undefined): boolean {
  if (!fileValues(host?.fileItems?.() ?? []).has(value)) return false;
  host?.onFileSelect?.(value);
  return true;
}

/**
 * @param items - Host menu entries.
 * @returns Values of its commands and submenus at every level.
 */
function fileValues(items: readonly QuireKitMenuEntry[]): Set<string> {
  return new Set(items.flatMap(item => item.kind === "separator" ? [] : [item.value, ...fileValues(item.children ?? [])]));
}

/**
 * @param items - One menu level.
 * @param hidden - Command values to leave out at every level.
 * @returns The level without those commands and the containers they leave empty.
 */
function omitEntries(items: readonly QuireKitMenuEntry[], hidden: ReadonlySet<string>): readonly QuireKitMenuEntry[] {
  const kept: QuireKitMenuEntry[] = [];
  for (const item of items) {
    if (hidden.has(item.value)) continue;
    if (item.kind === "separator") {
      if (kept.length && kept.at(-1)!.kind !== "separator") kept.push(item);
      continue;
    }
    if (!item.children) { kept.push(item); continue; }
    const children = omitEntries(item.children, hidden);
    if (children.length) kept.push({ ...item, children });
  }
  if (kept.at(-1)?.kind === "separator") kept.pop();
  return kept;
}
