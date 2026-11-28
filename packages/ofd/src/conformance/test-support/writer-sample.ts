import { OFDDocument } from "../../document";

const fontBytes = Uint8Array.of(0x4f, 0x54, 0x54, 0x4f, 0, 0, 0, 0);
const pngBytes = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const square = [
  { type: "move", x: 0, y: 0 },
  { type: "line", x: 10, y: 0 },
  { type: "line", x: 10, y: 10 },
  { type: "close" }
] as const;

/**
 * Authors one document through the published writer that touches every
 * feature it can emit: metadata and custom data, embedded font and image,
 * colour space, draw parameter, composite graphic unit, template page, page
 * resources, layers and nested page blocks, text with glyph mapping, clip and
 * actions, stroked and filled paths, bordered image, annotations, attachment,
 * bookmarks, outlines, open actions, permissions and viewer preferences.
 *
 * @returns Saved package bytes.
 */
export async function writerSamplePackage(): Promise<Uint8Array> {
  const document = OFDDocument.create({
    metadata: {
      documentId: "0123456789abcdef0123456789abcdef",
      title: "写出器样本",
      author: "conformance",
      subject: "全部文档信息字段",
      creator: "QuireKit",
      creatorVersion: "0.0.1",
      keywords: ["标准", "符合性"],
      creationDate: "2026-11-13",
      modificationDate: "2026-11-13",
      usage: "Magzine"
    }
  });
  document.addCustomData("用途", "符合性检测");

  // Phase 1: resources shared by every page.
  const font = document.embedFont(fontBytes, { fontName: "Sample Sans" });
  const image = document.embedImage(pngBytes);
  const rgb = document.registerColorSpace({ type: "DeviceRGB", bitsPerComponent: 8, palette: [[16, 32, 48]] });
  const drawParam = document.registerDrawParam({ lineWidth: 0.3, lineJoin: "Round", strokeColor: { colorSpace: rgb, value: [1, 2, 3] } });
  const composite = document.registerCompositeGraphicUnit({ width: 20, height: 10, thumbnail: image });
  composite.drawPath({ boundary: { x: 0, y: 0, width: 10, height: 10 }, commands: square, fillColor: { value: [0, 128, 0] } });
  const template = document.addTemplatePage({ width: 210, height: 297, name: "页眉", zOrder: "Background" });
  template.drawPath({ boundary: { x: 0, y: 0, width: 210, height: 10 }, commands: square, fillColor: { value: [240, 240, 240] } });
  const attachment = document.addAttachment(Uint8Array.of(1, 2, 3), { name: "附件.bin", format: "bin" });

  // Phase 2: pages with every graphic object kind and owner of actions.
  const first = document.addPage({ width: 210, height: 297 });
  const second = document.addPage({ width: 210, height: 297 });
  first.addTemplate(template, { zOrder: "Background" });
  first.drawText("fl 字", {
    boundary: { x: 20, y: 20, width: 40, height: 8 },
    font,
    size: 5,
    codes: [{ text: "fl 字", x: 0, y: 5, deltaX: [5, 5, 5] }],
    glyphTransforms: [{ codePosition: 0, codeCount: 2, glyphs: [42] }],
    fillColor: { value: [0, 0, 0] },
    strokeColor: { value: [255, 0, 0] },
    clips: [{ boundary: { x: 0, y: 0, width: 40, height: 8 }, commands: square }],
    actions: [{ type: "goto", destination: { page: second, type: "XYZ", left: 10, top: 20, zoom: 1 } }]
  });
  first.drawPath({
    boundary: { x: 20, y: 40, width: 10, height: 10 },
    commands: square,
    fillColor: { value: [0, 0, 255], alpha: 128 },
    strokeColor: { value: [255, 0, 0] },
    lineWidth: 0.5,
    dashPattern: [1, 1],
    actions: [{ type: "uri", uri: "https://example.test/" }, {
      type: "goto-attachment",
      attachment,
      region: [{
        start: [0, 0],
        commands: [
          { type: "line", x: 5, y: 0 },
          { type: "quadratic", controlX: 10, controlY: 0, x: 10, y: 5 },
          { type: "arc", radiusX: 4, radiusY: 2, rotation: 0, largeArc: false, sweep: true, x: 6, y: 9 },
          { type: "cubic", control1X: 5, control1Y: 10, control2X: 0, control2Y: 10, x: 0, y: 5 },
          { type: "close" }
        ]
      }]
    }]
  });
  first.drawImage(image, {
    boundary: { x: 40, y: 40, width: 20, height: 20 },
    border: { lineWidth: 0.2, color: { value: [0, 0, 0] } },
    actions: [{ type: "goto-bookmark", bookmark: "开头" }]
  });
  first.drawComposite(composite, { boundary: { x: 70, y: 40, width: 20, height: 10 }, drawParam });
  first.addPageBlock().addPageBlock().drawText("块", {
    boundary: { x: 20, y: 70, width: 10, height: 8 }, font, size: 5, codes: [{ text: "块", x: 0, y: 5 }]
  });
  first.addAction({ type: "goto", destination: { page: second, type: "FitR", left: 0, top: 0, right: 210, bottom: 297 } });
  first.addAnnotation({
    type: "Highlight", creator: "conformance", lastModDate: "2026-11-13",
    boundary: { x: 20, y: 20, width: 40, height: 8 }, remark: "批注", parameters: { color: "yellow" }
  }).addPageBlock().drawPath({ boundary: { x: 0, y: 0, width: 40, height: 8 }, commands: square, fillColor: { value: [255, 255, 0] } });
  second.resources().addImage(pngBytes);
  second.drawImage(second.resources().addImage(pngBytes), { boundary: { x: 10, y: 10, width: 10, height: 10 } });

  // Phase 3: document navigation and reader settings.
  document.addBookmark({ name: "开头", destination: { page: first, type: "XYZ", left: 10, top: 10, zoom: 1 } });
  document.addOutline({
    title: "目录",
    destination: { page: first, type: "FitH", top: 10 },
    children: [{ title: "第二页", destination: { page: second, type: "Fit" } }]
  });
  document.setOpenActions([{ type: "goto", destination: { page: first, type: "Fit" } }]);
  document.setPermissions({ edit: false, export: true, print: true, printCopies: 2 });
  document.setViewerPreferences({ pageMode: "UseOutlines", pageLayout: "OneColumn", zoomScale: 1.25 });
  return document.save();
}
