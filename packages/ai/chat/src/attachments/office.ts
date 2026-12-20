import { strFromU8, unzipSync } from "fflate";
import type { AiChatFilePart } from "./types";

const maximum = 32 * 1024 * 1024;

/**
 * Parse only text-bearing XML members. Never follow an external relationship or execute embedded content.
 * @param bytes - Zipped package supplied by the user.
 * @param name - Original filename.
 * @returns Ordered local parts with text and cell addresses.
 */
export function readOffice(bytes: Uint8Array, name: string): AiChatFilePart[] {
  let expanded = 0;
  let count = 0;
  const members = unzipSync(bytes, { filter(entry) {
    if (++count > 10000) throw new Error("Too many package members.");
    if (!/^(?:word\/document\.xml|(?:ppt|xl)\/(?:_rels\/)?(?:presentation|workbook)\.xml(?:\.rels)?|ppt\/slides\/slide\d+\.xml|xl\/(?:sharedStrings|worksheets\/sheet\d+)\.xml|OFD\.xml|(?:.*\/)?(?:Document|Content)\.xml)$/iu.test(entry.name)) return false;
    expanded += entry.originalSize;
    if (expanded > maximum || entry.originalSize > 12 * 1024 * 1024) throw new Error("Document exceeds the extraction limit.");
    return true;
  } });
  const visited = new Set<string>();
  /** @param path - Internal package member. @returns Parsed text-only XML tree. */
  function xml(path: string): Document {
    // A repeated relationship must not multiply the work allowed by the ZIP expansion limit.
    if (visited.has(path)) throw new Error("Duplicate document part.");
    visited.add(path);
    const member = members[path];
    if (!member) throw new Error("Missing document part.");
    const source = strFromU8(member);
    if (/<!DOCTYPE|<!ENTITY/iu.test(source)) throw new Error("Unsupported document declarations.");
    const tree = new DOMParser().parseFromString(source, "application/xml");
    if (tree.getElementsByTagName("parsererror").length) throw new Error("Invalid document XML.");
    return tree;
  }

  // Relationships, not filenames, establish presentation and worksheet order.
  if (/\.(?:pptx|xlsx)$/iu.test(name)) {
    const slides = /\.pptx$/iu.test(name);
    const folder = slides ? "ppt" : "xl";
    const root = slides ? "presentation.xml" : "workbook.xml";
    const relations = new Map(nodes(xml(`${folder}/_rels/${root}.rels`), "Relationship")
      .filter(item => item.getAttribute("TargetMode") !== "External")
      .map(item => [item.getAttribute("Id"), item.getAttribute("Target")]));
    const strings = !slides && members["xl/sharedStrings.xml"]
      ? nodes(xml("xl/sharedStrings.xml"), "si").map(item => textOf(item, "t")) : [];
    let size = 0;
    return nodes(xml(`${folder}/${root}`), slides ? "sldId" : "sheet").map((item, index) => {
      const id = [...item.attributes].find(attribute => attribute.localName === "id" && !!attribute.namespaceURI)?.value;
      const target = id && relations.get(id);
      if (!target) throw new Error("Missing relationship.");
      const tree = xml(resolvePart(folder, target));
      const text = slides ? nodes(tree, "p").map(row => textOf(row, "t")).filter(Boolean).join("\n")
        : rows(tree, strings);
      size += text.length;
      if (size > 2_000_000) throw new Error("Too much document text.");
      return { name: slides ? `Slide ${index + 1}` : item.getAttribute("name") ?? `Sheet ${index + 1}`, text };
    });
  }
  if (/\.ofd$/iu.test(name)) {
    const root = nodes(xml("OFD.xml"), "DocRoot")[0]?.textContent?.trim();
    if (!root) throw new Error("Missing OFD document.");
    const path = resolvePart("", root);
    return nodes(xml(path), "Page").map((page, index) => {
      const content = xml(resolvePart(path.slice(0, path.lastIndexOf("/") + 1), page.getAttribute("BaseLoc") ?? ""));
      return { name: `Page ${index + 1}`, text: nodes(content, "TextObject").map(item => textOf(item, "TextCode")).join("\n") };
    });
  }
  // A Word section is a semantic heading and its following paragraphs, never a guessed page number.
  const parts: AiChatFilePart[] = [];
  let title = "Document";
  let lines: string[] = [];
  for (const paragraph of nodes(xml("word/document.xml"), "p")) {
    const text = textOf(paragraph, "t");
    const style = nodes(paragraph, "pStyle")[0]?.getAttribute("w:val") ?? "";
    if (text && (/^(?:heading|标题)\s*\d/iu.test(style) || nodes(paragraph, "outlineLvl").length)) {
      if (lines.length) parts.push({ name: title, text: lines.join("\n") });
      title = text.slice(0, 100);
      lines = [];
    }
    if (text) lines.push(text);
  }
  if (lines.length) parts.push({ name: title, text: lines.join("\n") });
  return parts;
}

/** @param base - Directory owning the relationship. @param target - Relative part path. @returns Internal archive key. */
function resolvePart(base: string, target: string): string {
  if (/^(?:\w+:|\/\/)/u.test(target)) throw new Error("External reference.");
  return new URL(target, "https://package.invalid/" + (base ? base.replace(/\/?$/u, "/") : "")).pathname.slice(1);
}

/** @param root - XML tree. @param tag - Namespace-independent name. @returns Nodes in source order. */
function nodes(root: Document | Element, tag: string): Element[] {
  return Array.from(root.getElementsByTagNameNS("*", tag));
}

/** @param root - Text container. @param tag - Local text node name. @returns Joined runs. */
function textOf(root: Element, tag: string): string {
  return nodes(root, tag).map(item => item.textContent ?? "").join("");
}

/** @param sheet - Worksheet XML. @param strings - Shared strings in index order. @returns Sparse, addressable rows. */
function rows(sheet: Document, strings: readonly string[]): string {
  let size = 0;
  return nodes(sheet, "row").map(row => nodes(row, "c").map(cell => {
    const raw = nodes(cell, "v")[0]?.textContent;
    const kind = cell.getAttribute("t");
    const value = kind === "s" ? strings[Number(raw)] : kind === "inlineStr" ? textOf(cell, "t") : raw;
    if (value == null) return "";
    size += value.length;
    if (size > 2_000_000) throw new Error("Too much sheet text.");
    return `${cell.getAttribute("r")}=${value.replace(/[\t\r\n]/gu, " ")}`;
  }).filter(Boolean).join("\t")).filter(Boolean).join("\n");
}
