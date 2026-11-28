import { resolveSourceLocation } from "../../preservation/archive";
import { inspectArchiveRaster, rasterSignature } from "../../preservation/archive-check/raster/inspect";
import { parseSourceXml, sourceChild, sourceChildren } from "../../preservation/xml/parse";
import { medicalDocument } from "./layout";

/**
 * Verifies embedded image declarations against their actual files across document, template and page scope.
 * @param entries - Bounded package entries.
 * @returns Unresolved, unsupported or internally damaged image resources.
 */
export function medicalImageFindings(entries: ReadonlyMap<string, Uint8Array>): string[] {
  const xml = (path: string) => parseSourceXml(entries.get(path)!, path).root;
  const doc = xml(medicalDocument),
    common = sourceChild(doc, "CommonData")!,
    pages = sourceChild(doc, "Pages")!;
  const lists = new Set(
    [...sourceChildren(common, "PublicRes"), ...sourceChildren(common, "DocumentRes")].map((n) =>
      resolveSourceLocation(medicalDocument, n.text.trim())
    )
  );
  for (const node of [...sourceChildren(common, "TemplatePage"), ...sourceChildren(pages, "Page")]) {
    const path = resolveSourceLocation(medicalDocument, node.attributes.get("BaseLoc")!.value);
    for (const ref of sourceChildren(xml(path), "PageRes")) lists.add(resolveSourceLocation(path, ref.text.trim()));
  }
  const findings = [];
  const allowed = new Set(["BMP", "JPEG", "JPEG2000", "TIFF", "PNG", "JBIG2"]);
  const aliases: Record<string, string> = { JPG: "JPEG", JP2: "JPEG2000", J2K: "JPEG2000", TIF: "TIFF" };
  for (const path of lists) {
    const resource = xml(path),
      base = resource.attributes.get("BaseLoc")?.value ?? ".";
    for (const group of sourceChildren(resource, "MultiMedias"))
      for (const item of sourceChildren(group, "MultiMedia")) {
        if (item.attributes.get("Type")?.value !== "Image") continue;
        const file = sourceChild(item, "MediaFile")?.text.trim();
        if (!file) {
          findings.push("图像缺少文件位置：" + path);
          continue;
        }
        const target = resolveSourceLocation(path, file.startsWith("/") ? file : base + "/" + file),
          bytes = entries.get(target),
          format = bytes && rasterSignature(bytes);
        const declared = item.attributes.get("Format")?.value.toUpperCase();
        if (!bytes || !format || !allowed.has(format) || (declared && (aliases[declared] ?? declared) !== format))
          findings.push("图像格式、内容或位置不符：" + target);
        else if ((format === "PNG" || format === "JPEG") && inspectArchiveRaster(bytes).format.status !== "pass")
          findings.push("图像容器未通过检查：" + target);
      }
  }
  return findings;
}
