import { OFDDocument } from "../../document/document";
import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import type { SourceBase } from "../model/types";
import { sourceImageResource } from "../resources/read";
import { parseSourceXml, sourceChild, ofdNamespace } from "../xml/parse";
import { editableSourceDocument } from "./documents";
import type { OFDReplaceImageChange } from "./types";

/**
 * Replaces an isolated raster asset without changing IDs, geometry or unrelated content.
 * @param base - Effective source graph.
 * @param change - Complete replacement image.
 * @param entries - Transaction-owned archive entries.
 */
export function replaceSourceImage(
  base: SourceBase,
  change: OFDReplaceImageChange,
  entries: Map<string, Uint8Array>
): void {
  const image = sourceImageResource(base, change.key);
  editableSourceDocument(base, image.entry.object.documentPath);

  if (!(change.data instanceof Uint8Array) || change.data.length > 20 * 1024 * 1024) {
    throw new OFDSourceError("Image exceeds the 20 MiB replacement limit.");
  }

  const next = OFDDocument.create().embedImage(change.data);

  if (next.format !== image.resource.node.attributes.get("Format")?.value?.toUpperCase()) {
    throw new OFDSourceError("Image replacement must retain its native format.");
  }
  if (
    image.entry.element.children.length ||
    image.resource.node.children.length !== 1 ||
    image.resource.node.attributes.get("Type")?.value !== "Image"
  ) {
    throw new OFDSourceError("Image replacement requires an isolated plain raster.");
  }

  const resourceId = image.resource.node.attributes.get("ID")!.value;
  let references = 0;
  let assets = 0;
  // Check all native XML, including templates and annotations, before changing shared bytes.
  for (const [path, bytes] of base.entries) {
    if (!path.toLowerCase().endsWith(".xml")) {
      continue;
    }

    const root = base.xml.get(path)?.root ?? parseSourceXml(bytes, path).root;
    const assetBase =
      root.localName === "Res"
        ? resolveSourceLocation(path, `${root.attributes.get("BaseLoc")?.value ?? "."}/__asset__`)
        : undefined;
    const pending = [root];

    while (pending.length) {
      const node = pending.pop()!;
      if (node.namespace !== ofdNamespace) {
        continue;
      }
      for (const name of ["ResourceID", "Mask", "Substitution"]) {
        if (Number(node.attributes.get(name)?.value) === Number(resourceId)) {
          references++;
        }
      }

      const location = assetBase && sourceChild(node, "MediaFile")?.text.trim();

      if (location && resolveSourceLocation(assetBase!, location) === image.path) {
        assets++;
      }

      pending.push(...node.children);
    }
  }
  if (references !== 1 || assets !== 1) {
    throw new OFDSourceError(
      "Cannot replace a shared image resource; an isolated resource is required."
    );
  }
  if (
    image.data.length === next.data.length &&
    image.data.every((value, index) => value === next.data[index])
  ) {
    return;
  }

  entries.set(image.path, next.data.slice());
}
