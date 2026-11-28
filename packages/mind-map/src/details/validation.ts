import { readRecord, readText } from "../model/validation";
import { readMindMapTopicImage } from "./image";
import type { MindMapTopicDetails, MindMapDetailsPatch, MindMapParsedUrl } from "./types";
const keys = ["link", "note", "marker", "image", "kind", "props", "ref"];
/** Fields that require document version 7. */
export const mindMapSemanticDetailKeys = ["kind", "props", "ref"] as const;

/** @param input - Untrusted absolute destination. @returns Original permitted URL without implicit navigation. */
export function readMindMapLink(input: unknown): string {
  if (typeof input !== "string" || input.length > 2048 || !/^(?:https?:\/\/|mailto:)/iu.test(input)
    || /[\s\\\u0000-\u001f\u007f]/u.test(input)) throw new TypeError("link: expected an absolute http, https or mailto URL");
  const Url = (globalThis as unknown as { URL: new (value: string) => MindMapParsedUrl }).URL;
  let url: MindMapParsedUrl; try { url = new Url(input); } catch { throw new TypeError("link: expected an absolute URL"); }
  if (!["http:", "https:", "mailto:"].includes(url.protocol) || (url.protocol === "mailto:" ? !url.pathname : !url.hostname || !!url.username || !!url.password)) throw new TypeError("link: unsupported destination");
  return input;
}

/** @param input - Untrusted content fields. @returns Detached admitted properties only. */
export function readMindMapDetails(input: unknown): MindMapTopicDetails {
  const value = readRecord(input, keys, "details");
  if (value.marker !== undefined && !["priority-1", "priority-2", "priority-3"].includes(value.marker as string)) throw new TypeError("details.marker: unsupported marker");
  return Object.freeze({ ...(value.link !== undefined ? { link: readMindMapLink(value.link) } : {}),
    ...(value.note !== undefined ? { note: readText(value.note, "details.note") } : {}),
    ...(value.marker !== undefined ? { marker: value.marker as NonNullable<MindMapTopicDetails["marker"]> } : {}),
    ...(value.image !== undefined ? { image: readMindMapTopicImage(value.image) } : {}),
    ...(value.kind !== undefined ? { kind: readKind(value.kind) } : {}),
    ...(value.props !== undefined ? { props: readProps(value.props) } : {}),
    ...(value.ref !== undefined ? { ref: readRef(value.ref) } : {}) });
}

/** @param input - Untrusted topic type. @returns Lowercase slug. */
function readKind(input: unknown): string {
  if (typeof input !== "string" || !/^[a-z][a-z0-9-]{0,31}$/u.test(input)) throw new TypeError("details.kind: expected a lowercase slug of at most 32 characters");
  return input;
}

/** @param input - Untrusted properties. @returns Detached properties in their written order. */
function readProps(input: unknown): Readonly<Record<string, string>> {
  if (!input || typeof input !== "object" || Array.isArray(input) || Object.getPrototypeOf(input) !== Object.prototype) throw new TypeError("details.props: expected an object of text values");
  const entries = Object.entries(input as Record<string, unknown>);
  if (entries.length > 50) throw new RangeError("details.props: at most 50 properties");
  for (const [key, value] of entries) {
    if (!/^[A-Za-z_][A-Za-z0-9_.-]{0,63}$/u.test(key)) throw new TypeError(`details.props: invalid key ${key}`);
    if (typeof value !== "string" || value.length > 4000) throw new TypeError(`details.props.${key}: expected text of at most 4000 characters`);
  }
  return Object.freeze(Object.fromEntries(entries)) as Readonly<Record<string, string>>;
}

/** @param input - Untrusted referenced topic identity. @returns The identity, which may name a topic that no longer exists. */
function readRef(input: unknown): string {
  if (typeof input !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(input)) throw new TypeError("details.ref: expected a topic identity");
  return input;
}

/** @param details - Admitted topic content. @returns Lowest document version that can hold it. */
export function mindMapDetailsVersion(details: MindMapTopicDetails | undefined): 5 | 7 {
  return details && mindMapSemanticDetailKeys.some(key => details[key] !== undefined) ? 7 : 5;
}

/** @param input - Untrusted partial write. @returns Valid fields and explicit deletion intents. */
export function readMindMapDetailsPatch(input: unknown): MindMapDetailsPatch {
  const value = readRecord(input, keys, "details.patch");
  const live = Object.fromEntries(Object.entries(value).filter(([, field]) => field !== null));
  const fields = readMindMapDetails(live);
  return Object.freeze({ ...fields, ...Object.fromEntries(Object.entries(value).filter(([, field]) => field === null)) });
}

/** @param roots - Main and floating tree roots. @returns Lowest document version that can hold every topic's content. */
export function mindMapTreesDetailsVersion(roots: readonly { readonly details?: MindMapTopicDetails; readonly children: readonly unknown[] }[]): 5 | 7 {
  const visit = (node: { readonly details?: MindMapTopicDetails; readonly children: readonly unknown[] }): boolean =>
    mindMapDetailsVersion(node.details) === 7 || node.children.some(child => visit(child as typeof node));
  return roots.some(visit) ? 7 : 5;
}
