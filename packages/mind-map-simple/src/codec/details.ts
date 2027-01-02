import { mindMapMarkerGroupOf, mindMapTopicMarkers, readMindMapDetails, type MindMapLabelColor, type MindMapLabelColorName, type MindMapLabelColors, type MindMapTopicDetails } from "@quirekit/mind-map";
import { fromSimpleMarkerIcon, toSimpleMarkerIcon } from "./markers/vendor";
import type { MindMapTopicKindOption } from "../types";
// Kinds, properties and references travel under adapter keys; `tag` only displays them and is never read back.
export const simpleDetailsKeys = ["hyperlink", "note", "icon", "image", "imageSize", "imageTitle", "_quirekitKind", "_quirekitProps", "_quirekitRef", "_quirekitLabels", "tag"] as const;

/** Longest referenced-topic text shown in a reference tag. */
const REFERENCE_TAG_LENGTH = 24;
/** Neutral tag fill of kinds, references and labels without a colour; the renderer would otherwise colour each tag by its text. */
export const mindMapLabelDefaultColor = "#64748b";
/** Label fills by colour name, each dark enough for the white tag text the renderer draws. */
export const mindMapLabelFills: Readonly<Record<MindMapLabelColorName, string>> = Object.freeze({
  red: "#d3203f", orange: "#c2500a", yellow: "#8f6a00", green: "#18794e", blue: "#2563eb", purple: "#8145b5",
});
/** Tag text on fills too light for white. */
const DARK_TAG_TEXT = "#1e293b";

/** @param color - Stored label colour; absent for the default. @returns Fill drawn behind the label. */
export function mindMapLabelFill(color: MindMapLabelColor | undefined): string {
  if (color === undefined) return mindMapLabelDefaultColor;
  return color.startsWith("#") ? color : mindMapLabelFills[color as MindMapLabelColorName];
}

/** @param fill - `#rrggbb` background. @returns Dark text where white would fall below 4.5:1 and dark reads better; otherwise undefined for white. */
function tagTextColor(fill: string): string | undefined {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(fill.slice(at, at + 2), 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  // Dark slate has a relative luminance of about 0.022; the two contrasts meet where (L + .05)² = 1.05 × .072.
  return luminance > 0.225 ? DARK_TAG_TEXT : undefined;
}

/**
 * @param details - Admitted canonical content.
 * @param topicText - Reads the text of a topic in the same map, for reference tags; undefined when it no longer exists.
 * @param kindLabel - Display name of a kind identifier in its tag.
 * @param labelColors - Colour per label text of the whole map.
 * @returns Literal pinned fields consumed by native measurement.
 */
export function toSimpleDetails(details: MindMapTopicDetails | undefined, topicText: (id: string) => string | undefined = () => undefined,
  kindLabel: (kind: string) => string = kind => kind, labelColors: MindMapLabelColors = {}): Record<string, unknown> {
  if (!details) return {};
  const target = details.ref === undefined ? undefined : topicText(details.ref);
  const reference = details.ref === undefined ? undefined
    : target === undefined ? "↗ 引用已失效" : `↗ ${target.length > REFERENCE_TAG_LENGTH ? `${target.slice(0, REFERENCE_TAG_LENGTH)}…` : target}`;
  /** @param text - Shown text. @param color - Label colour, if any. @returns Display-only vendor tag. */
  const tag = (text: string, color?: MindMapLabelColor) => {
    const fill = mindMapLabelFill(color), ink = tagTextColor(fill);
    return { text, style: { fill, ...(ink ? { color: ink } : {}) } };
  };
  const tags = [...(details.kind === undefined ? [] : [tag(kindLabel(details.kind))]),
    ...(details.labels ?? []).map(label => tag(label, Object.hasOwn(labelColors, label) ? labelColors[label] : undefined)),
    ...(reference === undefined ? [] : [tag(reference)])];
  return { ...(details.kind !== undefined ? { _quirekitKind: details.kind } : {}), ...(details.props !== undefined ? { _quirekitProps: { ...details.props } } : {}),
    ...(details.ref !== undefined ? { _quirekitRef: details.ref } : {}), ...(details.labels !== undefined ? { _quirekitLabels: [...details.labels] } : {}), ...(tags.length ? { tag: tags } : {}), ...(details.link !== undefined ? { hyperlink: details.link } : {}), ...(details.note !== undefined ? { note: details.note } : {}),
    ...(mindMapTopicMarkers(details).length ? { icon: mindMapTopicMarkers(details).map(toSimpleMarkerIcon) } : {}),
    ...(details.image ? { image: details.image.dataUrl, imageSize: { width: details.image.width, height: details.image.height, custom: true }, imageTitle: details.image.alt } : {}) };
}

/** @param kinds - Host kind choices. @returns Display name of a kind, falling back to its identifier. */
export function simpleKindLabel(kinds: readonly MindMapTopicKindOption[] = []): (kind: string) => string {
  const names = new Map(kinds.flatMap(kind => kind.label ? [[kind.value, kind.label] as const] : []));
  return kind => names.get(kind) ?? kind;
}

/** @param data - Strictly admitted vendor node fields. @returns Canonical content, rejecting mismatched field combinations. */
export function fromSimpleDetails(data: Record<string, unknown>): MindMapTopicDetails | undefined {
  const value: Record<string, unknown> = {};
  if (data.hyperlink !== undefined) value.link = data.hyperlink;
  if (data.note !== undefined) value.note = data.note;
  if (data._quirekitKind !== undefined) value.kind = data._quirekitKind;
  if (data._quirekitProps !== undefined) value.props = data._quirekitProps;
  if (data._quirekitRef !== undefined) value.ref = data._quirekitRef;
  if (data._quirekitLabels !== undefined) value.labels = data._quirekitLabels;
  if (data.icon !== undefined) {
    if (!Array.isArray(data.icon) || !data.icon.length) throw new TypeError("Unsupported mind map marker");
    for (const icon of data.icon) {
      const id = fromSimpleMarkerIcon(icon), group = mindMapMarkerGroupOf(id);
      if (!group || value[group.field] !== undefined) throw new TypeError("Unsupported mind map marker");
      value[group.field] = id;
    }
  }
  if (data.image !== undefined) {
    const size = data.imageSize as Record<string, unknown> | undefined;
    if (!size || typeof size !== "object" || size.custom !== true || Object.keys(size).some(key => !["width", "height", "custom"].includes(key))) throw new TypeError("Invalid mind map image size");
    value.image = { dataUrl: data.image, width: size.width, height: size.height, alt: data.imageTitle };
  } else if (data.imageSize !== undefined || data.imageTitle !== undefined) throw new TypeError("Missing mind map image source");
  return Object.keys(value).length ? readMindMapDetails(value) : undefined;
}
