import { layoutSeal, type SealDesign, type SealLibraryItem } from "@quirekit/seal";
import { cleanSignatureImage, rasterizeSealArtwork, drawStrokeSignature, drawTypedSignature, type SignatureImage } from "@quirekit/seal/browser";
import type { EditorSealLibraryDraft, EditorSignatureFont } from "./types";

/** @param zh - Language of built-in choices. @returns Font choices when a host supplies none. */
export function signatureFonts(zh: boolean): readonly EditorSignatureFont[] {
  return [
    { label: zh ? "楷体" : "Regular script", family: '"LXGW WenKai", "KaiTi", "STKaiti", "Kaiti SC", serif' },
    { label: zh ? "行书" : "Handwriting", family: '"Ma Shan Zheng", "Zhi Mang Xing", "STXingkai", "Xingkai SC", cursive' }
  ];
}

/**
 * @param design - Current seal appearance, excluding any binding to a certificate.
 * @param document - Host font and canvas owner.
 * @param zh - Language of validation messages.
 * @returns New appearance and a warning if the rasterizer substituted fonts.
 */
export async function prepareSeal(design: SealDesign, document: Document, zh: boolean) {
  if (!design.name.text.trim()) throw new Error(zh ? "请填写名称。" : "Enter a name.");
  const raster = await rasterizeSealArtwork(layoutSeal(design), {document});
  const draft: EditorSealLibraryDraft = {
    kind:"seal", name:design.name.text, png:raster.png, size:{width:design.width,height:design.height}, source:{kind:"seal",design}
  };
  const notice = !raster.missingFonts.length ? "" : zh ? "本机缺少印章字体，图样使用了替代字体。" : "Some seal fonts were substituted.";
  return {draft,notice};
}

/**
 * @param source - Editable creation inputs for one signature.
 * @param picture - Cleaned file when the image method was chosen.
 * @param name - Display name.
 * @param width - Desired physical width in millimetres.
 * @param document - Rendering owner.
 * @param zh - Interface language.
 * @returns A raster and its proportional physical extent.
 */
export async function prepareSignature(source: Exclude<SealLibraryItem["source"],{kind:"seal"}>,
  picture: SignatureImage | undefined, name: string, width: number, document: Document, zh: boolean): Promise<EditorSealLibraryDraft> {
  if (!(width > 0 && Number.isFinite(width))) throw new Error(zh ? "请填写有效的签名宽度。" : "Enter a valid signature width.");
  const image = source.kind === "drawn" ? await drawStrokeSignature({...source,document})
    : source.kind === "typed" ? await drawTypedSignature({...source,document}) : picture;
  if (!image) throw new Error(zh ? "请先选择签名图片。" : "Choose a signature picture first.");
  return { kind:"signature", name, png:image.png, size:{width,height:width*image.size.height/image.size.width},source };
}

/**
 * @param zh - Language of appearance controls.
 * @param choices - Host handwriting faces, falling back to the bundled choices.
 * @param current - Previously saved font, including fonts currently absent from the host.
 * @returns Modes, inks and font selections shared by all signature forms.
 */
export function signatureOptions(zh: boolean, choices: readonly EditorSignatureFont[] = signatureFonts(zh), current?: string) {
  const fonts = choices.map(choice => ({ value: choice.family, label: choice.label }));
  if (current && !fonts.some(item => item.value === current)) fonts.push({ value: current, label: zh ? "已保存字体" : "Saved font" });
  return {
    fonts,
    modes: [{ value: "typed", label: zh ? "输入" : "Type" }, { value: "drawn", label: zh ? "手绘" : "Draw" }, { value: "image", label: zh ? "图片" : "Image" }],
    colors: [{ value: "#1f1f1f", label: zh ? "黑色" : "Black" }, { value: "#1d3fb8", label: zh ? "蓝色" : "Blue" }]
  };
}

/**
 * @param file - Photo chosen by the user.
 * @param owner - Document providing the image decoding environment.
 * @param zh - Language of input validation.
 * @returns Transparent preview bytes reused for the final appearance.
 */
export async function prepareSignaturePhoto(file: File, owner: Document, zh: boolean): Promise<SignatureImage> {
  if (file.size > 20 * 1024 * 1024) throw new Error(zh ? "请选择 20 MiB 以内的签名图片。" : "Choose an image under 20 MiB.");
  return cleanSignatureImage(new Uint8Array(await file.arrayBuffer()), { document: owner });
}
