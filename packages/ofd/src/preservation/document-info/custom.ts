import { OFDSourceError } from "../error";
import { sourceChild } from "../xml/parse";
import type { SourceEdit, SourceElement } from "../xml/types";
import { sourceCustomDataEntries } from "./read";

/**
 * @param value - Character data.
 * @returns XML-escaped text; a carriage return is a reference so it survives line-end normalization.
 */
export function escape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\r", "&#13;");
}

/**
 * @param value - Attribute value.
 * @returns Escaped for double quotes; whitespace controls are references so they survive attribute normalization.
 */
function escapeAttribute(value: string): string {
  return escape(value).replaceAll('"', "&quot;").replaceAll("\n", "&#10;").replaceAll("\t", "&#9;");
}

/**
 * @param value - Candidate text.
 * @returns Whether it is safe XML character data of a reasonable size.
 */
export function validText(value: string): boolean {
  return (
    value.length <= 4096 && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|\p{Surrogate}/u.test(value)
  );
}

/**
 * Plans the changes of custom properties. Setting a name changes the first entry of that name, or appends one; an empty
 * value removes every entry of that name. Other entries, unknown children and attributes keep their bytes, and a
 * container left without any child is removed with its last entry.
 * @param requested - Values by name, if any.
 * @param info - Existing DocInfo.
 * @param prefix - Namespace prefix.
 * @param element - Markup writer.
 * @returns Edits inside DocInfo, and the markup of a new container.
 */
export function customDataEdits(
  requested: Readonly<Record<string, string | null>> | undefined,
  info: SourceElement | undefined,
  prefix: string,
  element: (name: string, content: string) => string
): { edits: SourceEdit[]; container?: string } {
  if (requested === undefined) {
    return { edits: [] };
  }
  if (!requested || typeof requested !== "object" || Array.isArray(requested)) {
    throw new OFDSourceError("Invalid document custom data.");
  }

  const entries = info ? sourceCustomDataEntries(info) : [];
  const container = info ? sourceChild(info, "CustomDatas") : undefined;
  const entry = (name: string, value: string) =>
    `<${prefix}CustomData Name="${escapeAttribute(name)}">${escape(value)}</${prefix}CustomData>`;
  const edits: SourceEdit[] = [];
  const removed = new Set<SourceElement>();
  const added: string[] = [];

  for (const [name, value] of Object.entries(requested)) {
    if (
      !name ||
      !validText(name) ||
      (value != null && (typeof value !== "string" || !validText(value)))
    ) {
      throw new OFDSourceError("Invalid document custom data.");
    }

    const named = entries.filter(item => item.name === name);

    if (!value) {
      for (const item of named) {
        removed.add(item.element);
      }
      continue;
    }

    const first = named[0]?.element;

    if (!first) {
      added.push(entry(name, value));
    } else if (first.text !== value) {
      edits.push(
        first.selfClosing
          ? { start: first.outerStart, end: first.outerEnd, value: entry(name, value) }
          : { start: first.contentAt, end: first.closeAt, value: escape(value) }
      );
    }
  }
  if (!container) {
    return added.length ? { edits, container: element("CustomDatas", added.join("")) } : { edits };
  }
  // The container goes when nothing would remain in it.
  if (!added.length && removed.size && container.children.every(child => removed.has(child))) {
    return { edits: [{ start: container.outerStart, end: container.outerEnd, value: "" }] };
  }
  for (const item of removed) {
    edits.push({ start: item.outerStart, end: item.outerEnd, value: "" });
  }
  if (added.length) {
    edits.push(
      container.selfClosing
        ? {
            start: container.outerStart,
            end: container.outerEnd,
            value: element("CustomDatas", added.join(""))
          }
        : { start: container.closeAt, end: container.closeAt, value: added.join("") }
    );
  }
  return { edits };
}
