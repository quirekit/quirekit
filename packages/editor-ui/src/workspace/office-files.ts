import { projectFileShortcuts } from "./file-shortcuts";
import type { OfficeProduct } from "./types";

const fileLabels = {
  sheet: ["XLSX", "新建工作簿", "New workbook", "打开 XLSX…", "Open XLSX…"],
  pptx: ["PPTX", "新建演示文稿", "New presentation", "打开演示文稿…", "Open presentation…"],
  pdf: ["PDF", "新建 PDF", "New PDF", "打开 PDF…", "Open PDF…"],
  ofd: ["OFD", "新建文档", "New document", "打开 OFD…", "Open OFD…"]
} as const;

/**
 * @param product - Owner of the native file format and open action.
 * @param en - Use English labels.
 * @param platform - Platform of the owning window.
 * @returns Standard entries. Hosts include only operations they can actually perform.
 */
export function officeFileEntries(product: OfficeProduct, en: boolean, platform: string) {
  const keys = projectFileShortcuts(platform);
  const [format, createZh, createEn, openZh, openEn] = fileLabels[product];
  return {
    extension: "." + format.toLowerCase(),
    create: { value: "new", icon: "filePlus", label: en ? createEn : createZh },
    open: { value: product === "ofd" ? "import-ofd" : "open", icon: "folderOpen", label: en ? openEn : openZh,
      ...product !== "ofd" && { shortcut: keys.open } },
    save: { value: "save", icon: "save", label: en ? "Save" : "保存", shortcut: keys.save },
    download: { value: product === "ofd" ? "download" : "save", icon: "download",
      label: en ? "Download " + format + " copy" : "下载 " + format + " 副本", ...product !== "ofd" && { shortcut: keys.save } }
  } as const;
}
