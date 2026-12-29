import type { Node } from "@quirekit/pm";
import type { QuireAiDocumentSettingCapability, QuireAiDocumentSettingEntry } from "@quirekit/ai-contract";
import type { QuireDocumentChange, QuireDocumentTextPiece } from "../../document-sdk/types";
import type { QuireAiRegistry } from "../types";
import { diffQuireAiSequences } from "./sequence";

/** Title of the document settings section. */
export const quireAiSettingsTitle = "文档设置";

/**
 * Reads every document setting in declaration order.
 *
 * A failing reader leaves its group out rather than breaking the whole view.
 *
 * @param doc - Document root.
 * @param registry - Compiled facts.
 * @returns Setting entries.
 */
export function readQuireAiSettings(doc: Node, registry: Pick<QuireAiRegistry, "settings">): QuireAiDocumentSettingEntry[] {
  return registry.settings.flatMap(setting => {
    try {
      return [...setting.read(doc)];
    } catch {
      return [];
    }
  });
}

/**
 * Renders the settings section.
 * @param doc - Document root.
 * @param registry - Compiled facts.
 * @returns `## 文档设置` followed by one `label：value` line per entry, or nothing without settings.
 */
export function renderQuireAiSettings(doc: Node, registry: QuireAiRegistry): string[] {
  const entries = readQuireAiSettings(doc, registry);
  return entries.length === 0 ? [] : [`## ${quireAiSettingsTitle}`, ...entries.map(entry => `${entry.label}：${entry.value}`)];
}

/**
 * Lists changed document settings, paired by label, in the settings section.
 * @param source - Document before the edit.
 * @param candidate - Document after the edit.
 * @param settings - Setting groups to compare.
 * @returns Setting changes without document ranges.
 */
export function describeQuireAiSettingChanges(source: Node, candidate: Node, settings: readonly QuireAiDocumentSettingCapability[]): QuireDocumentChange[] {
  const before = new Map(readQuireAiSettings(source, { settings }).map(entry => [entry.label, entry.value]));
  const after = readQuireAiSettings(candidate, { settings });
  const changes: QuireDocumentChange[] = [];
  for (const entry of after) {
    const old = before.get(entry.label);
    before.delete(entry.label);
    if (old === entry.value) continue;
    if (old === undefined) {
      changes.push({ kind: "inserted", section: quireAiSettingsTitle, excerpt: `${entry.label}：${entry.value}`, formats: [] });
      continue;
    }
    changes.push(describeQuireAiSettingEdit(entry.label, old, entry.value));
  }
  for (const [label, value] of before) {
    changes.push({ kind: "removed", section: quireAiSettingsTitle, excerpt: `${label}：${value}`, formats: [] });
  }
  return changes;
}

/**
 * Describes one setting whose value changed.
 * @param label - Setting or part name.
 * @param before - Old value.
 * @param after - New value.
 * @returns Change with the kept, removed and inserted pieces of the value.
 */
export function describeQuireAiSettingEdit(label: string, before: string, after: string): QuireDocumentChange {
  const a = [...before], b = [...after];
  const pieces: QuireDocumentTextPiece[] = [{ kind: "same", text: `${label}：` }];
  for (const step of diffQuireAiSequences(a, b)) {
    const kind = step.kind;
    const text = kind === "inserted" ? b[step.b]! : a[step.a]!;
    const last = pieces.at(-1);
    if (last?.kind === kind) pieces[pieces.length - 1] = { kind, text: last.text + text };
    else pieces.push({ kind, text });
  }
  return { kind: "edited", section: quireAiSettingsTitle, excerpt: label, text: pieces, formats: [] };
}
