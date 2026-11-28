import { strToU8, zipSync } from "fflate";

const ns = `xmlns:ofd="http://www.ofdspec.org/2016"`;
const declaration = `<?xml version="1.0" encoding="UTF-8"?>\n`;

/** Highest identifier declared by the reference package. */
export const referenceMaxUnitId = 20;

/**
 * Package entries of a hand-written OFD that follows GB/T 33190-2016 exactly.
 *
 * Every part is written from the appendix schemas and body tables, not by a
 * QuireKit writer, so it serves as the conformance checker's negative control
 * and as a neutral starting point for preservation edits. It covers the entry,
 * document root (common data, template page, outline, permissions, viewer
 * preferences, bookmarks, attachments, annotations, custom tags), public
 * resources (colour space, draw parameter, embedded font, image, composite
 * graphic unit), one page with every graphic object kind, actions of each
 * owner, a template page, a page annotation and an attachment.
 *
 * @returns Entry text or bytes by package path.
 */
export function referenceEntries(): Record<string, string | Uint8Array> {
  return {
    "OFD.xml": `${declaration}<ofd:OFD ${ns} Version="1.0" DocType="OFD"><ofd:DocBody><ofd:DocInfo>`
      + `<ofd:DocID>0123456789abcdef0123456789abcdef</ofd:DocID><ofd:Title>参考文档</ofd:Title>`
      + `<ofd:CreationDate>2026-11-13</ofd:CreationDate><ofd:Creator>conformance fixture</ofd:Creator>`
      + `<ofd:CustomDatas><ofd:CustomData Name="用途">基准</ofd:CustomData></ofd:CustomDatas>`
      + `</ofd:DocInfo><ofd:DocRoot>Doc_0/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>`,
    "Doc_0/Document.xml": `${declaration}<ofd:Document ${ns}><ofd:CommonData>`
      + `<ofd:MaxUnitID>${referenceMaxUnitId}</ofd:MaxUnitID>`
      + `<ofd:PageArea><ofd:PhysicalBox>0 0 210 297</ofd:PhysicalBox></ofd:PageArea>`
      + `<ofd:PublicRes>PublicRes.xml</ofd:PublicRes>`
      + `<ofd:TemplatePage ID="2" Name="底纹" ZOrder="Background" BaseLoc="Tpls/Tpl_0/Content.xml"/>`
      + `</ofd:CommonData><ofd:Pages><ofd:Page ID="1" BaseLoc="Pages/Page_0/Content.xml"/></ofd:Pages>`
      + `<ofd:Outlines><ofd:OutlineElem Title="第一章"><ofd:Actions><ofd:Action Event="CLICK"><ofd:Goto>`
      + `<ofd:Dest Type="XYZ" PageID="1" Left="0" Top="0"/></ofd:Goto></ofd:Action></ofd:Actions></ofd:OutlineElem></ofd:Outlines>`
      + `<ofd:Permissions><ofd:Edit>true</ofd:Edit><ofd:Print Printable="true" Copies="-1"/></ofd:Permissions>`
      + `<ofd:Actions><ofd:Action Event="DO"><ofd:Goto><ofd:Bookmark Name="开头"/></ofd:Goto></ofd:Action></ofd:Actions>`
      + `<ofd:VPreferences><ofd:PageMode>UseOutlines</ofd:PageMode><ofd:ZoomMode>FitWidth</ofd:ZoomMode></ofd:VPreferences>`
      + `<ofd:Bookmarks><ofd:Bookmark Name="开头"><ofd:Dest Type="XYZ" PageID="1" Left="20" Top="20" Zoom="1"/></ofd:Bookmark></ofd:Bookmarks>`
      + `<ofd:Annotations>Annotations.xml</ofd:Annotations><ofd:CustomTags>CustomTags.xml</ofd:CustomTags>`
      + `<ofd:Attachments>Attachments.xml</ofd:Attachments></ofd:Document>`,
    "Doc_0/PublicRes.xml": `${declaration}<ofd:Res ${ns} BaseLoc="Res">`
      + `<ofd:ColorSpaces><ofd:ColorSpace ID="3" Type="RGB" BitsPerComponent="8"/></ofd:ColorSpaces>`
      + `<ofd:DrawParams><ofd:DrawParam ID="4" LineWidth="0.5" Join="Round"/></ofd:DrawParams>`
      + `<ofd:Fonts><ofd:Font ID="5" FontName="Reference Sans" FamilyName="Reference Sans">`
      + `<ofd:FontFile>font.otf</ofd:FontFile></ofd:Font></ofd:Fonts>`
      + `<ofd:MultiMedias><ofd:MultiMedia ID="6" Type="Image" Format="PNG"><ofd:MediaFile>image.png</ofd:MediaFile></ofd:MultiMedia></ofd:MultiMedias>`
      + `<ofd:CompositeGraphicUnits><ofd:CompositeGraphicUnit ID="7" Width="20" Height="20"><ofd:Content>`
      + `<ofd:PathObject ID="8" Boundary="0 0 20 20" Fill="true"><ofd:FillColor Value="0 128 0"/>`
      + `<ofd:AbbreviatedData>M 0 0 L 20 0 L 20 20 C</ofd:AbbreviatedData></ofd:PathObject>`
      + `</ofd:Content></ofd:CompositeGraphicUnit></ofd:CompositeGraphicUnits></ofd:Res>`,
    "Doc_0/Res/font.otf": Uint8Array.of(0x4f, 0x54, 0x54, 0x4f, 0, 0, 0, 0),
    "Doc_0/Res/image.png": Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    "Doc_0/Pages/Page_0/Content.xml": `${declaration}<ofd:Page ${ns}>`
      + `<ofd:Template TemplateID="2" ZOrder="Background"/>`
      + `<ofd:Area><ofd:PhysicalBox>0 0 210 297</ofd:PhysicalBox><ofd:ContentBox>20 20 170 257</ofd:ContentBox></ofd:Area>`
      + `<ofd:Content><ofd:Layer ID="9" Type="Body">`
      + `<ofd:TextObject ID="10" Boundary="20 20 60 10" Font="5" Size="5">`
      + `<ofd:Actions><ofd:Action Event="CLICK"><ofd:URI URI="https://example.test/"/></ofd:Action></ofd:Actions>`
      + `<ofd:FillColor Value="0 0 0" ColorSpace="3"/>`
      + `<ofd:CGTransform CodePosition="0" CodeCount="2" GlyphCount="1"><ofd:Glyphs>42</ofd:Glyphs></ofd:CGTransform>`
      + `<ofd:TextCode X="0" Y="5" DeltaX="5 5 5">fl 字</ofd:TextCode>`
      + `<ofd:TextCode Y="12" DeltaX="5">第二</ofd:TextCode></ofd:TextObject>`
      + `<ofd:PathObject ID="11" Boundary="20 40 50 20" DrawParam="4" Fill="true">`
      + `<ofd:Actions><ofd:Action Event="CLICK"><ofd:GotoA AttachID="att1"/></ofd:Action></ofd:Actions>`
      + `<ofd:StrokeColor Value="#FF 0 0"/><ofd:FillColor Value="0 0 255" Alpha="128"/>`
      + `<ofd:AbbreviatedData>M 0 0 L 50 0 Q 50 10 40 20 B 30 20 10 20 0 20 A 5 5 0 0 1 0 15 C</ofd:AbbreviatedData></ofd:PathObject>`
      + `<ofd:ImageObject ID="12" Boundary="80 20 30 30" CTM="30 0 0 30 0 0" ResourceID="6"/>`
      + `<ofd:CompositeObject ID="13" Boundary="120 20 20 20" ResourceID="7"/>`
      + `<ofd:PageBlock ID="14"><ofd:TextObject ID="15" Boundary="20 70 30 10" Font="5" Size="5">`
      + `<ofd:Clips><ofd:Clip><ofd:Area><ofd:Path Boundary="0 0 30 10"><ofd:AbbreviatedData>M 0 0 L 30 0 L 30 10 L 0 10 C</ofd:AbbreviatedData></ofd:Path></ofd:Area></ofd:Clip></ofd:Clips>`
      + `<ofd:TextCode X="0" Y="5">块</ofd:TextCode></ofd:TextObject></ofd:PageBlock>`
      + `<ofd:TextObject ID="20" Boundary="20 90 60 10" Font="5" Size="5"><ofd:FillColor Value="0 0 0"/>`
      + `<ofd:TextCode X="0" Y="5" DeltaX="5">正文</ofd:TextCode></ofd:TextObject>`
      + `</ofd:Layer></ofd:Content>`
      + `<ofd:Actions><ofd:Action Event="PO"><ofd:Goto><ofd:Dest Type="FitR" PageID="1" Left="0" Top="0" Right="210" Bottom="297"/></ofd:Goto></ofd:Action></ofd:Actions>`
      + `</ofd:Page>`,
    "Doc_0/Tpls/Tpl_0/Content.xml": `${declaration}<ofd:Page ${ns}><ofd:Content><ofd:Layer ID="16" Type="Background">`
      + `<ofd:PathObject ID="17" Boundary="0 0 210 10" Stroke="false" Fill="true"><ofd:FillColor Value="240 240 240"/>`
      + `<ofd:AbbreviatedData>M 0 0 L 210 0 L 210 10 L 0 10 C</ofd:AbbreviatedData></ofd:PathObject>`
      + `</ofd:Layer></ofd:Content></ofd:Page>`,
    "Doc_0/Attachments.xml": `${declaration}<ofd:Attachments ${ns}><ofd:Attachment ID="att1" Name="说明.txt" Format="txt" `
      + `CreationDate="2026-11-13T10:00:00" Size="0.01"><ofd:FileLoc>Attachments/note.txt</ofd:FileLoc></ofd:Attachment></ofd:Attachments>`,
    "Doc_0/Attachments/note.txt": "附件内容",
    "Doc_0/Annotations.xml": `${declaration}<ofd:Annotations ${ns}><ofd:Page PageID="1">`
      + `<ofd:FileLoc>Annots/Page_0/Annotation.xml</ofd:FileLoc></ofd:Page></ofd:Annotations>`,
    "Doc_0/Annots/Page_0/Annotation.xml": `${declaration}<ofd:PageAnnot ${ns}>`
      + `<ofd:Annot ID="18" Type="Highlight" Creator="fixture" LastModDate="2026-11-13"><ofd:Remark>批注</ofd:Remark>`
      + `<ofd:Parameters><ofd:Parameter Name="color">yellow</ofd:Parameter></ofd:Parameters>`
      + `<ofd:Appearance Boundary="20 20 60 10"><ofd:PathObject ID="19" Boundary="0 0 60 10" Stroke="false" Fill="true">`
      + `<ofd:FillColor Value="255 255 0" Alpha="96"/><ofd:AbbreviatedData>M 0 0 L 60 0 L 60 10 L 0 10 C</ofd:AbbreviatedData>`
      + `</ofd:PathObject></ofd:Appearance></ofd:Annot></ofd:PageAnnot>`,
    "Doc_0/CustomTags.xml": `${declaration}<ofd:CustomTags ${ns}><ofd:CustomTag NameSpace="urn:example:tags">`
      + `<ofd:FileLoc>Tags/tags.xml</ofd:FileLoc></ofd:CustomTag></ofd:CustomTags>`,
    "Doc_0/Tags/tags.xml": `${declaration}<tags xmlns="urn:example:tags"><tag ObjectRef="10">标题</tag></tags>`
  };
}

/**
 * Zips entries into an OFD package.
 *
 * @param entries - Entry text or bytes by package path.
 * @returns ZIP-encoded package.
 */
export function zipEntries(entries: Record<string, string | Uint8Array>): Uint8Array {
  return zipSync(Object.fromEntries(Object.entries(entries).map(([path, value]) =>
    [path, typeof value === "string" ? strToU8(value) : value])));
}

/**
 * Builds the reference package, optionally replacing entries.
 *
 * @param replace - Entries to substitute or add.
 * @returns ZIP-encoded package.
 */
export function referencePackage(replace: Record<string, string | Uint8Array> = {}): Uint8Array {
  return zipEntries({ ...referenceEntries(), ...replace });
}
