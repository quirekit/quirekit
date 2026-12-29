import { findSealPreset, layoutSeal, sealArtworkToSvg, sealPresets, type SealLibraryItem } from "@quirekit/seal";
import { englishPresets } from "./labels";
import type { EditorSealDraft, EditorSealField } from "./types";

/**
 * Starts a draft from a preset, keeping the holder's name and the seal code of an earlier draft.
 * @param preset - Preset identity; the first preset when unknown. @param previous - Draft being replaced.
 * @returns The new draft.
 */
export function createEditorSealDraft(preset: string, previous?: EditorSealDraft): EditorSealDraft {
  const found = findSealPreset(preset) ?? sealPresets[0]!, name = previous?.design.name.text ?? "示例科技有限公司";
  const design = found.design(name), code = previous?.design.code;
  return { preset: found.id, design: code && design.shape !== "square" ? { ...design, code } : design };
}

/**
 * @param locale - Product language.
 * @param item - An existing appearance, preserved until an explicit save.
 * @returns Initial appearance without changing the library item.
 */
export function initialEditorSealDraft(locale: string, item?: SealLibraryItem): EditorSealDraft {
  if (item?.source.kind === "seal") return {preset:"legal-name", design:item.source.design};
  const draft = createEditorSealDraft("legal-name");
  return locale === "zh-CN" ? draft : updateEditorSealField(draft,"name","Sample Studio");
}

/**
 * @param kind - Seal or handwritten signature.
 * @param locale - Language for field labels.
 * @param editing - Whether an existing item is being edited.
 * @returns Shared creation or edit dialog title.
 */
export function editorSealTitle(kind: "seal" | "signature", locale: string, editing: boolean): string {
  if (locale !== "zh-CN") return kind === "seal" ? "Seal" : "Signature";
  return kind === "seal" ? (editing ? "编辑印章" : "制作印章") : (editing ? "编辑签名" : "创建签名");
}

/**
 * @param value - Draft retained by the host.
 * @param locale - Language for interface labels and the preset basis.
 * @returns Available fields, numeric bounds and the escaped SVG preview from the seal renderer.
 */
export function editorSealFields(value: EditorSealDraft, locale: string) {
  const {design,preset} = value;
  const zh = locale === "zh-CN", square = design.shape === "square", circle = design.shape === "circle";
  const basis = zh ? findSealPreset(preset)?.basis : englishPresets[preset]?.basis;
  const width = circle ? (zh ? "直径（毫米）" : "Diameter (mm)") : (zh ? "宽（毫米）" : "Width (mm)");
  const name = square ? (zh ? "姓名" : "Name") : (zh ? "单位名称" : "Organization name");
  let preview = "";
  try { preview = sealArtworkToSvg(layoutSeal(design)); } catch { /* An incomplete size has no valid artwork yet. */ }
  return {
    preview,
    presetLabel: zh ? "印章类型" : "Seal type",
    basis: (zh ? "依据：" : "Basis: ") + (basis ?? ""),
    presets: sealPresets.map(item => ({value:item.id, label:zh ? item.label : englishPresets[item.id]?.label ?? item.label})),
    text: [
      {field:"name" as const, label:name, value:design.name.text, clearable:false, placeholder:""},
      ...square ? [] : [
        {field:"line" as const, label:zh ? "横排文字" : "Horizontal text", value:design.lines?.[0]?.text ?? "", clearable:true,
          placeholder:zh ? "如“合同专用章”，可留空" : "Optional"},
        ...design.centre?.kind === "text" ? [
          {field:"centre" as const, label:zh ? "中心文字" : "Centre text", value:design.centre.text, clearable:false, placeholder:""}
        ] : [],
        {field:"code" as const, label:zh ? "印章编码" : "Seal code", value:design.code ?? "", clearable:true, placeholder:zh ? "可留空" : "Optional"}
      ]
    ],
    dimensions: [
      {field:"width" as const,label:width,value:String(design.width)},
      ...circle ? [] : [{field:"height" as const,label:zh ? "高（毫米）" : "Height (mm)",value:String(design.height)}]
    ],
    bounds: {min:10,max:80,step:0.5},
    borderLabel: zh ? "边框（毫米）" : "Border (mm)",
    borders: [{value:"1",label:"1.0"},{value:"1.2",label:"1.2"}]
  };
}

/**
 * @param draft - Immutable host-owned appearance.
 * @param field - Changed field from the shared field catalog.
 * @param value - Text or millimetres as entered by the user.
 * @returns A new draft preserving unrelated fields, or the original for an incomplete number.
 */
export function updateEditorSealField(draft: EditorSealDraft, field: EditorSealField, value: string): EditorSealDraft {
  const {design,preset} = draft;
  switch (field) {
    case "name": return {preset,design:{...design,name:{...design.name,text:value}}};
    case "centre": return {preset,design:{...design,centre:{kind:"text",text:value}}};
    case "line": {
      const {lines,...rest} = design;
      return {preset,design:value ? {...rest,lines:[{...lines?.[0],text:value},...lines?.slice(1) ?? []]} : rest};
    }
    case "code": {
      const {code: _code,...rest} = design;
      return {preset,design:value ? {...rest,code:value} : rest};
    }
    default: {
      const amount = Number(value);
      if (!Number.isFinite(amount) || amount <= 0) return draft;
      if (field !== "border" && design.shape === "circle") return {preset,design:{...design,width:amount,height:amount}};
      return {preset,design:{...design,[field]:amount}};
    }
  }
}
