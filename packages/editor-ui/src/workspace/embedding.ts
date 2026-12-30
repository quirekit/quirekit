import type { QuireKitMenuEntry } from "@quirekit/ui/shared";
import type { EditorEmbeddingOption, ResolvedEditorEmbedding } from "./types";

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
