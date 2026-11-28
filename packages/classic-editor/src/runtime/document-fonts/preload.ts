import {
  normalizeQuireDocumentFontTable,
  parseQuireFontFaceName,
  resolveQuireFontSubstitutionCandidates,
  type QuireJSONContent
} from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import { readQuireNormalLineHeightSamples } from "@quirekit/renderer";
import { readClassicDocumentFontNeeds, readClassicNodeFontNeeds } from "./needs";
import type { ClassicDocumentFontNeeds } from "./types";

/** Default bound on waiting for document fonts, matching the browser block period for web fonts. */
export const classicDocumentFontPreloadTimeoutMs = 3000;

/** Bound on waiting for a mounted document's fonts; shorter than the first-paint gate so the one layout stays hidden. */
export const classicMountFontPreloadTimeoutMs = 2500;

/** Loads confirmed ready per font set; loaded faces stay usable, so the answer does not expire. */
const readyLoads = new WeakMap<FontFaceSet, Set<string>>();

/** One `FontFaceSet.load` request. */
interface FontLoad {
  /** CSS font shorthand. */
  readonly font: string;
  /** Characters whose faces are loaded. */
  readonly text: string;
}

/**
 * Loads the web-font faces a document's text needs before it is committed, so
 * the first layout measures with the final faces and the document is drawn once.
 *
 * Requested families go through the same substitution as layout; only families
 * registered in the host font set can be loaded, and `FontFaceSet.load` fetches
 * just the faces whose unicode ranges cover the document's characters. Faces
 * that miss the bound still arrive later through the normal font-change relayout.
 *
 * @param document - Canonical document about to be committed.
 * @param fonts - Host font set, absent outside a browser.
 * @param timeoutMs - Longest wait.
 * @param signal - Import cancellation.
 * @returns Settles when the faces are ready, the bound elapses, or the import is cancelled.
 */
export async function preloadClassicDocumentFonts(document: QuireJSONContent, fonts: FontFaceSet | undefined,
  timeoutMs = classicDocumentFontPreloadTimeoutMs, signal?: AbortSignal): Promise<void> {
  if (fonts === undefined || signal?.aborted) return;
  const needs = readClassicDocumentFontNeeds(document);
  await waitForFontLoads(fonts, resolveFontLoads(needs, document.attrs?.fontTable, fonts), timeoutMs, signal);
}

/**
 * Starts loading the web-font faces a mounted document still needs before its first layout.
 *
 * @param document - Document node the view mounts.
 * @param fonts - Host font set, absent outside a browser.
 * @param timeoutMs - Longest wait.
 * @returns Settles when the faces are ready or the bound elapses; undefined when nothing needs loading.
 */
export function startClassicDocumentFontPreload(document: PMNode, fonts: FontFaceSet | undefined,
  timeoutMs = classicDocumentFontPreloadTimeoutMs): Promise<void> | undefined {
  if (fonts === undefined) return undefined;
  const needs = readClassicNodeFontNeeds(document);
  const pending = resolveFontLoads(needs, document.attrs.fontTable, fonts).filter(load => !isFontReady(fonts, load));
  if (pending.length === 0) return undefined;
  return waitForFontLoads(fonts, pending, timeoutMs).then(completed => {
    if (completed) for (const load of pending) markFontReady(fonts, load);
  });
}

/**
 * Lists the loads that cover a document's text in registered substitute families.
 *
 * A weight face name such as `Noto Sans SC SemiBold` renders as its typographic family at that
 * weight, so it loads that weight, for the characters of the runs that name it when known.
 *
 * @param needs - Requested families, characters and bold use.
 * @param fontTableSource - Document alternate-name table.
 * @param fonts - Host font set.
 * @returns One load per registered family and needed weight.
 */
function resolveFontLoads(needs: ClassicDocumentFontNeeds, fontTableSource: unknown, fonts: FontFaceSet): FontLoad[] {
  if (needs.characters === "") return [];
  const registered = new Set<string>();
  for (const face of fonts) registered.add(normalizeFamily(face.family));
  const fontTable = normalizeQuireDocumentFontTable(fontTableSource);
  const loads = new Map<string, string>();
  for (const family of needs.families) {
    const face = parseQuireFontFaceName(family);
    const weights = face !== null ? [`${face.weight} `] : needs.bold ? ["", "bold "] : [""];
    const text = face === null ? needs.characters : needs.runCharacters.get(family) ?? needs.characters;
    for (const candidate of resolveQuireFontSubstitutionCandidates({ requestedFamily: family, fontTable })) {
      if (!registered.has(normalizeFamily(candidate.family))) continue;
      for (const weight of weights) {
        const font = `${weight}16px ${quoteFamily(candidate.family)}`;
        const known = loads.get(font);
        loads.set(font, known === undefined ? text : [...new Set(known + text)].join(""));
      }
    }
  }
  // Layout also probes each font's normal line height with one sample glyph per script.
  return [...loads].map(([font, text]) => ({ font, text: text + readQuireNormalLineHeightSamples(text) }));
}

/**
 * @param fonts - Host font set.
 * @param loads - Fonts and the characters to load them for.
 * @param timeoutMs - Longest wait.
 * @param signal - Optional cancellation.
 * @returns Whether every load ended before the bound elapsed or the signal aborted.
 */
async function waitForFontLoads(fonts: FontFaceSet, loads: readonly FontLoad[],
  timeoutMs: number, signal?: AbortSignal): Promise<boolean> {
  if (loads.length === 0) return true;
  const pending = loads.map(load => fonts.load(load.font, load.text).catch(() => []));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const completed = await Promise.race([
    Promise.all(pending).then(() => true),
    new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), timeoutMs); }),
    new Promise<boolean>(resolve => signal?.addEventListener("abort", () => resolve(false), { once: true })),
  ]);
  if (timer !== undefined) clearTimeout(timer);
  return completed;
}

/** @param fonts - Host font set. @param load - Load whose faces are known to be ready. */
function markFontReady(fonts: FontFaceSet, load: FontLoad): void {
  let ready = readyLoads.get(fonts);
  if (ready === undefined) readyLoads.set(fonts, ready = new Set());
  ready.add(`${load.font}\u0000${load.text}`);
}

/**
 * @param fonts - Host font set.
 * @param load - Font and the characters to cover.
 * @returns Whether every face covering the text is loaded; an unparsable shorthand counts as ready.
 */
function isFontReady(fonts: FontFaceSet, load: FontLoad): boolean {
  // `check` scans every face of the families for long text; a remount of the same document repeats it.
  if (readyLoads.get(fonts)?.has(`${load.font}\u0000${load.text}`) === true) return true;
  try {
    if (!fonts.check(load.font, load.text)) return false;
    markFontReady(fonts, load);
    return true;
  } catch {
    return true;
  }
}

/** @param family - CSS family name, possibly quoted. @returns Comparable family key. */
function normalizeFamily(family: string): string {
  return family.replace(/^["']|["']$/gu, "").trim().toLocaleLowerCase("en-US");
}

/** @param family - Family name. @returns CSS family token. */
function quoteFamily(family: string): string {
  return `"${family.replaceAll("\\", "\\\\").replaceAll("\"", "\\\"")}"`;
}
