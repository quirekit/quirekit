import type { SealDesign, SealFonts, SealPreset } from "./types";

/** Ink colour of DB4403/T 383.6 5.3. */
export const sealRed = "rgb(218, 37, 29)";

/** Song (宋体) for seal text and Arial for letters and digits (DB4403/T 383.6 5.4; 国发〔1999〕25 号第十七条). */
export const sealSongFonts: SealFonts = Object.freeze({
  han: '"SimSun", "Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", serif',
  latin: 'Arial, "Helvetica Neue", Helvetica, sans-serif'
});

/** FangSong (仿宋) for invoice seals (DB4403/T 383.6 5.4.1). */
export const sealFangSongFonts: SealFonts = Object.freeze({
  han: '"FangSong", "FangSong_GB2312", "STFangsong", "Fangsong SC", serif',
  latin: sealSongFonts.latin
});

/**
 * @param diameter - Seal diameter. @param name - Arc text. @param rest - Remaining fields.
 * @returns A round seal design with the common border and ink.
 */
function round(diameter: number, name: string, rest: Partial<SealDesign> = {}): SealDesign {
  return { shape: "circle", width: diameter, height: diameter, border: 1.2, color: sealRed, name: { text: name }, fonts: sealSongFonts, ...rest };
}

/** Starting designs; every value is an initial value the user may change. */
export const sealPresets: readonly SealPreset[] = Object.freeze([
  { id: "legal-name", label: "单位法定名称章", basis: "DB4403/T 383.6 附录 A；国发〔1999〕25 号第十四条",
    design: name => round(42, name, { centre: { kind: "star", diameter: 14 } }) },
  { id: "contract", label: "合同专用章", basis: "DB4403/T 383.6 附录 A；国发〔1999〕25 号第二十二条",
    design: name => round(40, name, { lines: [{ text: "合同专用章" }] }) },
  { id: "finance", label: "财务专用章", basis: "DB4403/T 383.6 附录 A；国发〔1999〕25 号第二十二条",
    design: name => round(40, name, { lines: [{ text: "财务专用章" }] }) },
  { id: "foreign-enterprise", label: "外资企业章", basis: "DB4403/T 383.6 附录 A",
    design: name => ({ ...round(45, name), shape: "ellipse", height: 30 }) },
  { id: "internal-body", label: "机关内设机构章", basis: "国发〔1999〕25 号第十三条",
    design: name => {
      // The first part runs along the arc and the last part, after a space, sits on a line below the star.
      const [arc, ...tail] = name.trim().split(/\s+/u);
      return round(42, arc ?? "", { centre: { kind: "star", diameter: 14 }, ...tail.length ? { lines: [{ text: tail.join("") }] } : {} });
    } },
  { id: "social-organisation", label: "社会组织专用章", basis: "民办非企业单位印章管理规定",
    design: name => round(38, name, { centre: { kind: "star", diameter: 12 }, lines: [{ text: "专用章" }] }) },
  { id: "invoice", label: "发票专用章", basis: "DB4403/T 383.6 5.4.1；尺寸以税务机关规定为准",
    design: name => ({ shape: "ellipse", width: 40, height: 30, border: 1.0, color: sealRed, name: { text: name },
      centre: { kind: "text", text: "000000000000000000" }, lines: [{ text: "发票专用章" }], fonts: sealFangSongFonts }) },
  { id: "personal-name", label: "负责人名章", basis: "DB4403/T 383.6 附录 A",
    design: name => ({ shape: "square", width: 20, height: 20, border: 1.0, color: sealRed, name: { text: name }, fonts: sealSongFonts }) }
] satisfies readonly SealPreset[]);

/**
 * Finds a preset by identity.
 * @param id - Preset identity. @returns The preset, or undefined.
 */
export function findSealPreset(id: string): SealPreset | undefined {
  return sealPresets.find(preset => preset.id === id);
}
