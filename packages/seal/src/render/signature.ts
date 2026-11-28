import type { SealStroke } from "../library/types";
import type { SignatureImage, SignaturePen } from "./types";
import { sealFontAvailable } from "./canvas";

/** Pixels per millimetre of drawn signatures: 300 dpi. */
const scale = 300 / 25.4;
/** Space kept around the ink, in millimetres. */
const margin = 1;

/** @param doc - Document. @param width - Pixels. @param height - Pixels. @returns Canvas and its context. */
function canvas(doc: Document, width: number, height: number): { readonly canvas: HTMLCanvasElement; readonly context: CanvasRenderingContext2D } {
  const element = doc.createElement("canvas");
  element.width = Math.max(1, Math.ceil(width)); element.height = Math.max(1, Math.ceil(height));
  const context = element.getContext("2d");
  if (!context) throw new Error("浏览器无法创建画布，不能生成签名。");
  return { canvas: element, context };
}

/**
 * Crops a canvas to its ink with a small margin and encodes it.
 * @param source - Canvas with transparent background. @param doc - Document. @param pixelsPerMillimetre - Resolution.
 * @returns Image, or an error when nothing is drawn.
 */
async function crop(source: HTMLCanvasElement, doc: Document, pixelsPerMillimetre: number): Promise<SignatureImage> {
  const context = source.getContext("2d")!, { width, height } = source, data = context.getImageData(0, 0, width, height).data;
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3]! <= 8) continue;
    if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
  }
  if (right < 0) throw new Error("没有可用的签名笔迹。");
  const pad = Math.round(margin * pixelsPerMillimetre);
  left = Math.max(0, left - pad); top = Math.max(0, top - pad); right = Math.min(width - 1, right + pad); bottom = Math.min(height - 1, bottom + pad);
  const out = canvas(doc, right - left + 1, bottom - top + 1);
  out.context.drawImage(source, left, top, right - left + 1, bottom - top + 1, 0, 0, right - left + 1, bottom - top + 1);
  const blob = await new Promise<Blob | null>(resolve => out.canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("浏览器无法生成签名图片。");
  return { png: new Uint8Array(await blob.arrayBuffer()),
    size: { width: Math.round(out.canvas.width / pixelsPerMillimetre * 10) / 10, height: Math.round(out.canvas.height / pixelsPerMillimetre * 10) / 10 } };
}

/**
 * Draws a typed name in a handwriting-style font.
 * @param options - Text, font list, ink colour and letter height in millimetres (8 by default), and the document.
 * @returns Cropped image.
 */
export async function drawTypedSignature(options: { readonly text: string; readonly font: string; readonly color: string; readonly height?: number;
  readonly document?: Document }): Promise<SignatureImage> {
  const doc = options.document ?? document, size = (options.height ?? 8) * scale, text = options.text.trim();
  if (!text) throw new Error("请输入签名文字。");
  const probe = canvas(doc, 1, 1).context;
  const faces = await doc.fonts.load(`${size}px ${options.font}`, text);
  if (!faces.length && !sealFontAvailable(probe, options.font)) throw new Error("所选签名字体不可用，请安装字体或选择其他创建方式。");
  probe.font = `${size}px ${options.font}`;
  const width = probe.measureText(text).width + size;
  const { canvas: element, context } = canvas(doc, width, size * 1.8);
  context.font = `${size}px ${options.font}`; context.fillStyle = options.color; context.textBaseline = "middle";
  context.fillText(text, size / 2, size * 0.9);
  return crop(element, doc, scale);
}

/**
 * Draws hand-written strokes with a pen whose width follows pressure, smoothing between points.
 * @param options - Strokes in millimetres, ink colour, base pen width in millimetres (0.7 by default), and the document.
 * @returns Cropped image.
 */
export async function drawStrokeSignature(options: { readonly strokes: readonly SealStroke[]; readonly color: string; readonly pen?: number;
  readonly document?: Document }): Promise<SignatureImage> {
  const doc = options.document ?? document, pen = options.pen ?? 0.7;
  let maxX = 0, maxY = 0, count = 0;
  for (const stroke of options.strokes) for (const point of stroke.points) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y) || point.x < 0 || point.y < 0) throw new Error("签名笔迹坐标无效。");
    maxX = Math.max(maxX, point.x); maxY = Math.max(maxY, point.y); count++;
  }
  if (!count) throw new Error("请先书写签名。");
  const { canvas: element, context } = canvas(doc, (maxX + pen * 2) * scale, (maxY + pen * 2) * scale);
  context.scale(scale, scale);
  paintSignatureStrokes(context, options.strokes, options);
  return crop(element, doc, scale);
}

/**
 * Paints pressure-aware, midpoint-smoothed strokes in millimetre coordinates.
 * @param context - Canvas context whose current transform maps millimetres to pixels.
 * @param strokes - Retained pen strokes.
 * @param options - Ink and pen width.
 */
export function paintSignatureStrokes(context: CanvasRenderingContext2D, strokes: readonly SealStroke[], options: SignaturePen): void {
  const pen = options.pen ?? 0.7;
  context.strokeStyle = context.fillStyle = options.color; context.lineCap = "round"; context.lineJoin = "round";
  for (const { points: line } of strokes) {
    if (!line.length) continue;
    if (line.length === 1) { context.beginPath(); context.arc(line[0]!.x, line[0]!.y, pen * (0.5 + line[0]!.pressure / 2) / 2, 0, Math.PI * 2); context.fill(); continue; }
    // Each segment runs from the midpoint before a point to the midpoint after it, bending through the point, so joins stay smooth.
    for (let index = 1; index < line.length; index++) {
      const previous = line[index - 1]!, point = line[index]!, next = line[index + 1];
      context.beginPath();
      context.lineWidth = pen * (0.5 + (previous.pressure + point.pressure) / 4);
      const start = index === 1 ? previous : { x: (previous.x + point.x) / 2, y: (previous.y + point.y) / 2 };
      context.moveTo(start.x, start.y);
      const end = next ? { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 } : point;
      context.quadraticCurveTo(point.x, point.y, end.x, end.y);
      context.stroke();
    }
  }
}

/**
 * Turns a photo or scan of a signature into ink on a transparent background: light pixels become transparent, darker
 * ones keep their colour with opacity growing with darkness. The width defaults to 36 mm.
 * @param bytes - PNG or JPEG. @param options - Wanted width in millimetres and the document.
 * @returns Cropped image.
 */
export async function cleanSignatureImage(bytes: Uint8Array, options: { readonly width?: number; readonly document?: Document } = {}): Promise<SignatureImage> {
  const doc = options.document ?? document, bitmap = await createImageBitmap(new Blob([bytes.slice()]));
  const ratio = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
  const { canvas: element, context } = canvas(doc, bitmap.width * ratio, bitmap.height * ratio);
  try { context.drawImage(bitmap, 0, 0, element.width, element.height); } finally { bitmap.close(); }
  const image = context.getImageData(0, 0, element.width, element.height), data = image.data;
  for (let index = 0; index < data.length; index += 4) {
    const luminance = 0.299 * data[index]! + 0.587 * data[index + 1]! + 0.114 * data[index + 2]!;
    // Paper (luminance above 200) disappears; ink fades in up to full opacity at luminance 120 and below.
    data[index + 3] = Math.round(data[index + 3]! * Math.min(1, Math.max(0, (200 - luminance) / 80)));
  }
  context.putImageData(image, 0, 0);
  const cropped = await crop(element, doc, 1), width = options.width ?? 36;
  return { png: cropped.png, size: { width, height: Math.round(width * cropped.size.height / cropped.size.width * 10) / 10 } };
}
