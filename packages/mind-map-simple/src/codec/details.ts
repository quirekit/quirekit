import { mindMapMarkerGroupOf, mindMapTopicMarkers, readMindMapDetails, type MindMapTopicDetails } from "@quirekit/mind-map";
import { fromSimpleMarkerIcon, toSimpleMarkerIcon } from "./markers/vendor";
import type { MindMapTopicKindOption } from "../types";
// Kinds, properties and references travel under adapter keys; `tag` only displays them and is never read back.
export const simpleDetailsKeys = ["hyperlink", "note", "icon", "image", "imageSize", "imageTitle", "_quirekitKind", "_quirekitProps", "_quirekitRef", "_quirekitLabels", "tag"] as const;

/** Longest referenced-topic text shown in a reference tag. */
const REFERENCE_TAG_LENGTH = 24;
/** One neutral tag colour; the renderer draws tag text in white and otherwise colours each tag by its text. */
const TAG_STYLE = Object.freeze({ fill: "#64748b" });

/**
 * @param details - Admitted canonical content.
 * @param topicText - Reads the text of a topic in the same map, for reference tags; undefined when it no longer exists.
 * @param kindLabel - Display name of a kind identifier in its tag.
 * @returns Literal pinned fields consumed by native measurement.
 */
export function toSimpleDetails(details: MindMapTopicDetails | undefined, topicText: (id: string) => string | undefined = () => undefined,
  kindLabel: (kind: string) => string = kind => kind): Record<string, unknown> {
  if (!details) return {};
  const target = details.ref === undefined ? undefined : topicText(details.ref);
  const reference = details.ref === undefined ? undefined
    : target === undefined ? "↗ 引用已失效" : `↗ ${target.length > REFERENCE_TAG_LENGTH ? `${target.slice(0, REFERENCE_TAG_LENGTH)}…` : target}`;
  const tags = [details.kind === undefined ? undefined : kindLabel(details.kind), ...(details.labels ?? []), reference].filter((tag): tag is string => tag !== undefined).map(text => ({ text, style: { ...TAG_STYLE } }));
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
