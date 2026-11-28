const ns = "http://www.ofdspec.org/2016";

/** Each referenced file of the fixture with the kind the report gives it. */
export const referencedFiles: readonly { readonly path: string; readonly kind: string }[] = [
  { path: "Doc_0/PublicRes.xml", kind: "资源" },
  { path: "Doc_0/DocumentRes.xml", kind: "资源" },
  { path: "Doc_0/Pages/Page_0/PageRes.xml", kind: "资源" },
  { path: "Doc_0/Tpls/Tpl_0/Content.xml", kind: "模板页" },
  { path: "Doc_0/Res/font.ttf", kind: "字体" },
  { path: "Doc_0/Res/image.png", kind: "多媒体" },
  { path: "Doc_0/Pages/Page_0/local.png", kind: "多媒体" },
  { path: "Doc_0/Res/profile.icc", kind: "颜色配置" },
  { path: "Doc_0/Annots/Annotations.xml", kind: "注释索引" },
  { path: "Doc_0/Annots/Page_0/Annotation.xml", kind: "注释" },
  { path: "Doc_0/Attachs/Attachments.xml", kind: "附件列表" },
  { path: "Doc_0/Attachs/note.txt", kind: "附件" },
  { path: "Doc_0/Tags/CustomTags.xml", kind: "自定义标引" },
  { path: "Doc_0/Tags/data.xml", kind: "自定义数据" },
  { path: "Doc_0/Tags/schema.xsd", kind: "自定义数据模式" },
  { path: "Doc_0/Extensions.xml", kind: "扩展信息" },
  { path: "Doc_0/ext.dat", kind: "扩展数据" },
  { path: "Doc_0/Signs/Signatures.xml", kind: "签名列表" },
  { path: "Doc_0/Signs/Sign_0/Signature.xml", kind: "签名" },
  { path: "Doc_0/Signs/Sign_0/Seal.esl", kind: "印章" },
  { path: "Doc_0/Signs/Sign_0/SignedValue.dat", kind: "签名值" },
  { path: "Doc_0/Versions/Version_0.xml", kind: "版本" },
  { path: "Doc_0/Versions/v0.xml", kind: "版本文件" }
];

/**
 * Builds a package in which every kind of GB/T 33190 file reference occurs once.
 * @param options - `missing` drops that file; `signed` and `versions` add the signature and version parts.
 * @returns Package entries as text.
 */
export function referenceFixture(options: { readonly missing?: string; readonly signed?: boolean; readonly versions?: boolean } = {}): Map<string, string> {
  const entries = new Map<string, string>([
    ["OFD.xml", `<ofd:OFD xmlns:ofd="${ns}" Version="1.0" DocType="OFD"><ofd:DocBody><ofd:DocInfo><ofd:DocID>x</ofd:DocID></ofd:DocInfo><ofd:DocRoot>Doc_0/Document.xml</ofd:DocRoot>${
      options.versions ? `<ofd:Versions><ofd:Version ID="v0" Index="0" Current="true" BaseLoc="Doc_0/Versions/Version_0.xml"/></ofd:Versions>` : ""}${
      options.signed ? "<ofd:Signatures>Doc_0/Signs/Signatures.xml</ofd:Signatures>" : ""}</ofd:DocBody></ofd:OFD>`],
    ["Doc_0/Document.xml", `<ofd:Document xmlns:ofd="${ns}"><ofd:CommonData><ofd:MaxUnitID>30</ofd:MaxUnitID><ofd:PageArea><ofd:PhysicalBox>0 0 210 297</ofd:PhysicalBox></ofd:PageArea>`
      + `<ofd:PublicRes>PublicRes.xml</ofd:PublicRes><ofd:DocumentRes>DocumentRes.xml</ofd:DocumentRes><ofd:TemplatePage ID="3" BaseLoc="Tpls/Tpl_0/Content.xml"/></ofd:CommonData>`
      + `<ofd:Pages><ofd:Page ID="1" BaseLoc="Pages/Page_0/Content.xml"/></ofd:Pages><ofd:Annotations>Annots/Annotations.xml</ofd:Annotations>`
      + `<ofd:Attachments>Attachs/Attachments.xml</ofd:Attachments><ofd:CustomTags>Tags/CustomTags.xml</ofd:CustomTags><ofd:Extensions>Extensions.xml</ofd:Extensions></ofd:Document>`],
    ["Doc_0/PublicRes.xml", `<ofd:Res xmlns:ofd="${ns}" BaseLoc="Res"><ofd:ColorSpaces><ofd:ColorSpace ID="4" Type="RGB"><ofd:ICCProfile>profile.icc</ofd:ICCProfile></ofd:ColorSpace></ofd:ColorSpaces>`
      + `<ofd:Fonts><ofd:Font ID="5" FontName="Sans"><ofd:FontFile>font.ttf</ofd:FontFile></ofd:Font></ofd:Fonts></ofd:Res>`],
    ["Doc_0/DocumentRes.xml", `<ofd:Res xmlns:ofd="${ns}" BaseLoc="Res"><ofd:MultiMedias><ofd:MultiMedia ID="6" Type="Image"><ofd:MediaFile>image.png</ofd:MediaFile></ofd:MultiMedia></ofd:MultiMedias></ofd:Res>`],
    ["Doc_0/Pages/Page_0/PageRes.xml", `<ofd:Res xmlns:ofd="${ns}"><ofd:MultiMedias><ofd:MultiMedia ID="7" Type="Image"><ofd:MediaFile>local.png</ofd:MediaFile></ofd:MultiMedia></ofd:MultiMedias></ofd:Res>`],
    ["Doc_0/Pages/Page_0/Content.xml", `<ofd:Page xmlns:ofd="${ns}">${
      // A page whose template is missing cannot be opened; the declaration alone still names the file.
      options.missing === "Doc_0/Tpls/Tpl_0/Content.xml" ? "" : `<ofd:Template TemplateID="3"/>`}<ofd:PageRes>PageRes.xml</ofd:PageRes><ofd:Content><ofd:Layer ID="2"></ofd:Layer></ofd:Content></ofd:Page>`],
    ["Doc_0/Tpls/Tpl_0/Content.xml", `<ofd:Page xmlns:ofd="${ns}"><ofd:Content><ofd:Layer ID="8"></ofd:Layer></ofd:Content></ofd:Page>`],
    ["Doc_0/Res/font.ttf", "\u0000\u0001\u0000\u0000"],
    ["Doc_0/Res/image.png", "\u0089PNG"],
    ["Doc_0/Pages/Page_0/local.png", "\u0089PNG"],
    ["Doc_0/Res/profile.icc", "icc"],
    ["Doc_0/Annots/Annotations.xml", `<ofd:Annotations xmlns:ofd="${ns}"><ofd:Page PageID="1"><ofd:FileLoc>Page_0/Annotation.xml</ofd:FileLoc></ofd:Page></ofd:Annotations>`],
    ["Doc_0/Annots/Page_0/Annotation.xml", `<ofd:PageAnnot xmlns:ofd="${ns}"></ofd:PageAnnot>`],
    ["Doc_0/Attachs/Attachments.xml", `<ofd:Attachments xmlns:ofd="${ns}"><ofd:Attachment ID="9" Name="note" Format="txt"><ofd:FileLoc>note.txt</ofd:FileLoc></ofd:Attachment></ofd:Attachments>`],
    ["Doc_0/Attachs/note.txt", "note"],
    ["Doc_0/Tags/CustomTags.xml", `<ofd:CustomTags xmlns:ofd="${ns}"><ofd:CustomTag NameSpace="urn:example"><ofd:SchemaLoc>schema.xsd</ofd:SchemaLoc><ofd:FileLoc>data.xml</ofd:FileLoc></ofd:CustomTag></ofd:CustomTags>`],
    ["Doc_0/Tags/data.xml", "<data/>"],
    ["Doc_0/Tags/schema.xsd", "<schema/>"],
    ["Doc_0/Extensions.xml", `<ofd:Extensions xmlns:ofd="${ns}"><ofd:Extension AppName="example" RefId="1"><ofd:Property Name="a">b</ofd:Property><ofd:ExtendData>ext.dat</ofd:ExtendData></ofd:Extension></ofd:Extensions>`],
    ["Doc_0/ext.dat", "ext"]
  ]);
  if (options.signed) {
    entries.set("Doc_0/Signs/Signatures.xml", `<ofd:Signatures xmlns:ofd="${ns}"><ofd:MaxSignId>1</ofd:MaxSignId><ofd:Signature ID="1" Type="Seal" BaseLoc="Sign_0/Signature.xml"/></ofd:Signatures>`);
    entries.set("Doc_0/Signs/Sign_0/Signature.xml", `<ofd:Signature xmlns:ofd="${ns}"><ofd:SignedInfo><ofd:Provider ProviderName="x"/><ofd:SignatureMethod>1.2.156.10197.1.501</ofd:SignatureMethod>`
      + `<ofd:References CheckMethod="1.2.156.10197.1.401"><ofd:Reference FileRef="/Doc_0/Document.xml"><ofd:CheckValue>AA==</ofd:CheckValue></ofd:Reference></ofd:References>`
      + `<ofd:Seal><ofd:BaseLoc>Seal.esl</ofd:BaseLoc></ofd:Seal></ofd:SignedInfo><ofd:SignedValue>SignedValue.dat</ofd:SignedValue></ofd:Signature>`);
    entries.set("Doc_0/Signs/Sign_0/Seal.esl", "seal");
    entries.set("Doc_0/Signs/Sign_0/SignedValue.dat", "value");
  }
  if (options.versions) {
    entries.set("Doc_0/Versions/Version_0.xml", `<ofd:DocVersion xmlns:ofd="${ns}" ID="v0"><ofd:FileList><ofd:File ID="f0">v0.xml</ofd:File></ofd:FileList><ofd:DocRoot>../Document.xml</ofd:DocRoot></ofd:DocVersion>`);
    entries.set("Doc_0/Versions/v0.xml", "<v/>");
  }
  if (options.missing) entries.delete(options.missing);
  return entries;
}
