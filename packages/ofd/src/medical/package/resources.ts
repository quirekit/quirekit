import { resolveSourceLocation } from "../../preservation/archive";
import type { OFDSourceDocument } from "../../preservation/source";
import { applySourceEdits } from "../../preservation/xml/edits";
import { parseSourceXml, sourceChild, sourceChildren, ofdNamespace } from "../../preservation/xml/parse";
import type { SourceElement, SourceEdit } from "../../preservation/xml/types";
import { inspectOFDFont } from "../../text/font-evidence/read";
import { ofdXmlElement as el, renderOFDXmlDocument } from "../../xml";
import { medicalDocument } from "./layout";

const utf8 = new TextEncoder();

/**
 * @param source - Settled paper with embedded resources.
 * @returns Problems rendering its used characters and glyphs.
 */
export function medicalFontFindings(source: OFDSourceDocument): string[] {
  const files = new Map(source.fontFiles(medicalDocument).map((file) => [file.id, file.path]));
  const problems: string[] = [];
  for (const [id, usage] of source.fontUsage(medicalDocument)) {
    const path = files.get(id),
      data = path && source.readEntry(path);
    if (!data) {
      problems.push("纸面字型未嵌入：" + id);
      continue;
    }
    const points = [...usage.codePoints].filter((code) => code >= 32 && code !== 0x2028 && code !== 0x2029);
    const evidence = inspectOFDFont(data, points.map((point) => String.fromCodePoint(point)).join(""));
    const missing = points.filter((_, index) => !evidence.glyphs[index]);
    if (missing.length)
      problems.push(
        "字型 " +
          id +
          " 缺少纸面字符：" +
          missing
            .slice(0, 8)
            .map((p) => "U+" + p.toString(16).toUpperCase())
            .join("、")
      );
    if ([...usage.glyphIds].some((g) => g < 0 || g >= evidence.glyphCount))
      problems.push("字型 " + id + " 的成形字形编号越界。");
  }
  return problems;
}

/**
 * Makes the document-level font registration refer to the exact same embedded outlines as the public declaration.
 * @param entries - Admitted paper and resource parts.
 * @param common - CommonData before writing.
 * @param edits - Document insertions to apply atomically.
 * @param maximum - Highest allocated ID.
 * @returns Highest ID after creating distinct public aliases.
 */
export function registerMedicalFonts(
  entries: Map<string, Uint8Array>,
  common: SourceElement,
  edits: SourceEdit[],
  maximum: number
): number {
  const docResources = sourceChildren(common, "DocumentRes");
  const name = "DocumentRes.xml",
    destination = "Doc_0/" + name;
  const existing = entries.get(destination);
  const base = existing ? parseSourceXml(existing, destination).root.attributes.get("BaseLoc")?.value ?? "." : "Res";
  const directory = resolveSourceLocation(destination, base + "/__file__").replace(/__file__$/u, "");
  const docFontPaths = new Set<string>();
  const fonts: ReturnType<typeof el>[] = [];
  for (const kind of ["DocumentRes", "PublicRes"] as const) {
    for (const part of sourceChildren(common, kind)) {
      const path = resolveSourceLocation(medicalDocument, part.text.trim()),
        resource = parseSourceXml(entries.get(path)!, path);
      const dir = resource.root.attributes.get("BaseLoc")?.value ?? ".";
      const changes: SourceEdit[] = [];
      for (const group of sourceChildren(resource.root, "Fonts"))
        for (const font of sourceChildren(group, "Font")) {
          const file = sourceChild(font, "FontFile"),
            id = font.attributes.get("ID");
          if (!file || !id) continue;
          const target = resolveSourceLocation(path, file.text.startsWith("/") ? file.text : dir + "/" + file.text);
          if (kind === "DocumentRes") {
            docFontPaths.add(target);
            continue;
          }
          if (docFontPaths.has(target)) continue;
          // Keep page Font IDs unchanged in DocumentRes; public declarations use distinct IDs pointing at the same font bytes.
          if (font.children.some((c) => c !== file)) throw new Error("尚未支持带扩展字型描述的资源。");
          const attributes = Object.fromEntries(
            [...font.attributes].filter(([key]) => !key.startsWith("xmlns")).map(([key, a]) => [key, a.value])
          );
          changes.push({ start: id.start, end: id.end, value: String(++maximum) });
          if (!target.startsWith(directory)) throw new Error("字型不在文档资源目录内。");
          fonts.push(el("ofd:Font", attributes, [el("ofd:FontFile", {}, [target.slice(directory.length)])]));
        }
      if (changes.length) entries.set(path, utf8.encode(applySourceEdits(resource.text, changes)));
    }
  }
  if (!fonts.length) return maximum;
  const path = destination;
  if (existing) {
    if (!docResources.some((r) => resolveSourceLocation(medicalDocument, r.text.trim()) === path))
      throw new Error("文档资源路径已占用。");
    const xml = parseSourceXml(existing, path);
    if (xml.root.selfClosing) throw new Error("未支持自闭合文档资源清单。");
    const body = renderOFDXmlDocument(el("ofd:Fonts", { "xmlns:ofd": ofdNamespace }, fonts)).replace(
      /^<\?xml[^>]*>\s*/u,
      ""
    );
    entries.set(
      path,
      utf8.encode(applySourceEdits(xml.text, [{ start: xml.root.closeAt, end: xml.root.closeAt, value: body }]))
    );
  } else {
    entries.set(
      path,
      utf8.encode(
        renderOFDXmlDocument(el("ofd:Res", { "xmlns:ofd": ofdNamespace, BaseLoc: "Res" }, [el("ofd:Fonts", {}, fonts)]))
      )
    );
    const at = sourceChildren(common, "PublicRes").at(-1)!.outerEnd;
    edits.push({
      start: at,
      end: at,
      value: '<ofd:DocumentRes xmlns:ofd="' + ofdNamespace + '">' + name + "</ofd:DocumentRes>"
    });
  }
  return maximum;
}
