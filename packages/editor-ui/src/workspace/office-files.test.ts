import { describe, expect, it } from "vitest";
import { editorUIFileLanguage, editorUIFileLocale } from "./file-language";
import { officeFileEntries } from "./office-files";

describe("Office file projection", () => {
  it("keeps typed filenames, import actions and platform keycaps aligned", () => {
    const pdf = officeFileEntries("pdf", false, "MacIntel");
    expect(pdf.open).toEqual({value:"open",icon:"folderOpen",label:"打开 PDF…",shortcut:["⌘","O"]});
    expect(pdf.extension).toBe(".pdf");
    expect(officeFileEntries("sheet", true, "Linux").download).toMatchObject({label:"Download XLSX copy",shortcut:["Ctrl","S"]});
    expect(officeFileEntries("pptx", false, "Win32").create.label).toBe("新建演示文稿");
    expect(officeFileEntries("ofd", false, "Win32").open.value).toBe("import-ofd");
  });

  it("changes locale only for an actual language option", () => {
    const group = editorUIFileLanguage("en", "Language", "Chinese").children?.[0];
    expect(group?.selectedValue).toBe("lang-en");
    expect(group?.children?.map(option => editorUIFileLocale(option.value))).toEqual(["zh-CN", "en"]);
    expect(editorUIFileLocale("language")).toBeUndefined();
  });
});
