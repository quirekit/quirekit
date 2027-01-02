import { mindMapLabelColorNames, type MindMapLabelColor, type MindMapLabelColorsPatch, type MindMapTopicDetails } from "@quirekit/mind-map";
import { mindMapLabelFill, mindMapLabelFills } from "@quirekit/mind-map-simple";
import type { MindMapOutlineEntry, MindMapTopicKindOption } from "@quirekit/mind-map-simple";
import type { MindEditorTranslate } from "../../locale/types";

const KIND_PATTERN = /^[a-z][a-z0-9-]{0,31}$/u;

/**
 * @param outline - Accepted topics in canvas order.
 * @param current - The edited topic's possibly staged kind.
 * @param choices - Domain kinds provided by the embedding application.
 * @param t - Workspace language.
 * @returns Offered kinds first and additional values already used by this map last.
 */
export function mindTopicKinds(outline: readonly MindMapOutlineEntry[], current: string,
  choices: readonly MindMapTopicKindOption[] | undefined, t: MindEditorTranslate) {
  const offered = (choices ?? []).filter(item => KIND_PATTERN.test(item.value)).map(item => ({ value: item.value, label: item.label ?? item.value,
    ...(item.label ? { description: item.description ? `${item.value} · ${item.description}` : item.value } : item.description ? { description: item.description } : {}),
    keywords: [item.value] }));
  const known = new Set(offered.map(item => item.value));
  const used = [...new Set([...outline.flatMap(entry => entry.kind ? [entry.kind] : []), ...(current ? [current] : [])])]
    .filter(value => !known.has(value)).map(value => ({ value, label: value, ...(offered.length ? { group: t("kindsInMap") } : {}) }));
  return [...offered, ...used];
}

/**
 * @param value - Picked or typed kind, or empty to clear it.
 * @param choices - Map and host kinds currently offered.
 * @param allowCustom - Whether new values can be typed.
 * @returns Canonical value and any validation failure to localize.
 */
export function mindTopicKindChoice(value: string | undefined, choices: readonly {value: string}[], allowCustom = true) {
  const kind = value?.trim().toLowerCase() ?? "";
  const error = kind && !KIND_PATTERN.test(kind) ? "kindInvalid" as const :
    kind && !allowCustom && !choices.some(item => item.value === kind) ? "kindNotOffered" as const : null;
  return {kind,error};
}

/** @param suggestions - Host label catalog. @param labels - Current topic labels.
 * @returns One-click labels not already selected. */
export function mindTopicLabels(suggestions: readonly string[] | undefined, labels: readonly string[]) {
  return [...new Set(suggestions ?? [])].filter(label => label.trim() && !labels.includes(label));
}

/**
 * @param outline - Accepted topics in canvas order.
 * @param selectedId - Current topic, excluded as its own target.
 * @param reference - A saved or pending target, possibly deleted.
 * @param t - Workspace language.
 * @returns Available targets including a lost reference until explicitly cleared.
 */
export function mindTopicReferences(outline: readonly MindMapOutlineEntry[], selectedId: string | null, reference: string, t: MindEditorTranslate) {
  const entries = outline.filter(entry => entry.id !== selectedId).map(entry => ({ value: entry.id, label: entry.text || t("emptyTopic") }));
  const missing = reference !== "none" && !entries.some(entry => entry.value === reference)
    ? [{ value: reference, label: t("missingRef", { id: reference }) }] : [];
  return [{ value: "none", label: t("noRef") }, ...missing, ...entries];
}

/** @param image - Original topic picture. @returns Presets respecting the 512px height cap, including the current width. */
export function mindTopicImageSizes(image: MindMapTopicDetails["image"]) {
  return [...new Set([128, 192, 256, 384, 512, image?.width ?? 256])]
    .filter(width => !image || width * image.height / image.width <= 512)
    .sort((a, b) => a - b).map(width => ({ value: String(width), label: `${width} px` }));
}

/** @param image - Original topic picture. @param value - Explicit display width.
 * @returns A proportional size patch without touching the source. */
export function mindTopicImageSize(image: MindMapTopicDetails["image"], value: string | undefined) {
  const width = Number(value);
  if (!image || !Number.isFinite(width) || width <= 0) return;
  return { image: { ...image, width, height: Math.max(1, Math.round(width * image.height / image.width)) } };
}

/** @param t - Workspace language. @param color - Current label colour; absent for the default.
 * @returns The neutral default, every preset and the exact colour, each with the fill drawn on the canvas, and the one in use. */
export function mindLabelColorChoices(t: MindEditorTranslate, color: MindMapLabelColor | undefined) {
  const names = { red: "colorRed", orange: "colorOrange", yellow: "colorYellow", green: "colorGreen", blue: "colorBlue", purple: "colorPurple" } as const;
  const fill = mindMapLabelFill(color), custom = color !== undefined && color.startsWith("#");
  const items = [{ value: "default", label: t("colorDefault"), fill: mindMapLabelFill(undefined) },
    ...mindMapLabelColorNames.map(value => ({ value, label: t(names[value]), fill: mindMapLabelFills[value] })),
    { value: "custom", label: t("customColor"), fill: custom ? fill : undefined }];
  return { items, fill, value: custom ? "custom" : color ?? "default" };
}

/** @param label - Label to colour. @param choice - Preset name, `#rrggbb` in any case, or the default, which clears the colour.
 * @returns A patch limited to this label. */
export function mindLabelColorPatch(label: string, choice: string): MindMapLabelColorsPatch {
  const exact = choice.toLowerCase();
  return { [label]: exact.startsWith("#") ? exact as MindMapLabelColor : mindMapLabelColorNames.find(name => name === choice) ?? null };
}
