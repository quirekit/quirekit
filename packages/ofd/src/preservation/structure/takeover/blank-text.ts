import { formatOFDBox } from "../../../writer/format";
import { OFDSourceError } from "../../error";
import { copySourceBoundary } from "../../model/boundary";
import type { SourceBase } from "../../model/types";
import { applySourceEdits } from "../../xml/edits";
import { ofdNamespace, sourceChild, sourceChildren } from "../../xml/parse";
import type { SourceEdit } from "../../xml/types";
import { editableSourceDocument, nextSourceObjectId } from "../documents";
import { hasSourceFont } from "../fonts";
import type { OFDInsertBlankTextChange } from "./types";

/**
 * Starts the text of a page that has none: one empty text object at the end of its body layer, which an editing region
 * can then adopt. A page without a body layer gets one. The new object takes the next ID and raises `MaxUnitID`.
 * @param base - Current source graph.
 * @param change - Page, box and font.
 * @param entries - Transaction-owned archive map.
 */
export function insertSourceBlankText(
  base: SourceBase,
  change: OFDInsertBlankTextChange,
  entries: Map<string, Uint8Array>
): void {
  const page = base.pages.find(item => item.path === change.pagePath);
  if (!page) {
    throw new OFDSourceError("Unknown target page.");
  }

  const document = editableSourceDocument(base, page.documentPath);
  const box = copySourceBoundary(change.boundary);
  const color = change.color ?? [0, 0, 0];

  if (
    box.width <= 0 ||
    box.height <= 0 ||
    !(change.size > 0 && change.size <= 500) ||
    !hasSourceFont(base, page.documentPath, undefined, change.fontId) ||
    color.length !== 3 ||
    color.some(channel => !Number.isInteger(channel) || channel < 0 || channel > 255)
  ) {
    throw new OFDSourceError("Invalid blank text.");
  }

  let id = nextSourceObjectId(base, page.documentPath);
  const object =
    `<ofd:TextObject xmlns:ofd="${ofdNamespace}" ID="${id}" Boundary="${formatOFDBox(box)}" Font="${change.fontId}" Size="${change.size}">` +
    `<ofd:FillColor Value="${color.join(" ")}"/><ofd:TextCode X="0" Y="${change.size}"></ofd:TextCode></ofd:TextObject>`;
  // The body layer holds page text; the object goes after its last drawing, or into a new body layer.
  const xml = base.xml.get(page.path)!;
  const content = sourceChild(xml.root, "Content");
  const edits: SourceEdit[] = [];
  const body =
    content &&
    sourceChildren(content, "Layer").find(
      layer => (layer.attributes.get("Type")?.value ?? "Body") === "Body"
    );

  if (body && !body.selfClosing) {
    edits.push({ start: body.closeAt, end: body.closeAt, value: object });
  } else if (body) {
    edits.push({
      start: body.outerStart,
      end: body.outerEnd,
      value: `${xml.text.slice(body.outerStart, body.outerEnd).replace(/\s*\/>$/u, ">")}${object}</${body.name}>`
    });
  } else {
    const layer = `<ofd:Layer xmlns:ofd="${ofdNamespace}" ID="${++id}" Type="Body">${object}</ofd:Layer>`;
    if (content && !content.selfClosing) {
      edits.push({ start: content.closeAt, end: content.closeAt, value: layer });
    } else {
      const at = content
        ? content.outerStart
        : (xml.root.children.find(
            child => child.namespace === ofdNamespace && child.localName === "Actions"
          )?.outerStart ?? xml.root.closeAt);
      edits.push({
        start: at,
        end: content ? content.outerEnd : at,
        value: `<ofd:Content xmlns:ofd="${ofdNamespace}">${layer}</ofd:Content>`
      });
    }
  }

  entries.set(page.path, new TextEncoder().encode(applySourceEdits(xml.text, edits)));
  const max = sourceChild(sourceChild(document, "CommonData")!, "MaxUnitID")!;
  entries.set(
    page.documentPath,
    new TextEncoder().encode(
      applySourceEdits(base.xml.get(page.documentPath)!.text, [
        { start: max.contentAt, end: max.closeAt, value: String(id) }
      ])
    )
  );
}
