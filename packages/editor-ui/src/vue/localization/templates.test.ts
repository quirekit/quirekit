import { describe, expect, it } from "vitest";
import { createEnglishMessageLookup } from "./templates";

const lookup = createEnglishMessageLookup(new Map([
  ["无法读取文件“{0}”。", "Cannot read “{0}”."],
  ["无法打开文件：{0}", "Cannot open the file: {0}"],
  ["原因未知", "Unknown reason"],
  ["共 {0} 页可以打印", "{0} pages can be printed"],
  ["第 {0} 页共 {1} 页可以打印", "Page {0} of {1} can be printed"],
  ["添加{0}", "Add {0}"],
  ["{0}（细节：{1}）", "{0} (details: {1})"],
  ["{0}：{1}", "{0}: {1}"],
  ["{0}{1}", "{0}{1}"],
  ["页", "Page"]
]));

describe("createEnglishMessageLookup", () => {
  it("translates exact entries and finished messages through placeholder entries", () => {
    expect(lookup("原因未知")).toBe("Unknown reason");
    expect(lookup("无法读取文件“报告.ofd”。")).toBe("Cannot read “报告.ofd”.");
  });

  it("translates captured values that have entries of their own", () => {
    expect(lookup("无法打开文件：原因未知")).toBe("Cannot open the file: Unknown reason");
  });

  it("lets full-width marks anchor short Chinese entries", () => {
    expect(lookup("无法读取文件“a.ofd”。（细节：原因未知）")).toBe("Cannot read “a.ofd”. (details: Unknown reason)");
    expect(lookup("页：码")).toBeUndefined();
  });

  it("prefers the longer entry when two placeholder entries match", () => {
    expect(lookup("第 3 页共 9 页可以打印")).toBe("Page 3 of 9 can be printed");
    expect(lookup("共 9 页可以打印")).toBe("9 pages can be printed");
  });

  it("ignores placeholder entries with little Chinese text and leaves unknown messages alone", () => {
    expect(lookup("页面")).toBeUndefined();
    expect(lookup("添加批注失败")).toBeUndefined();
    expect(lookup("未知的消息")).toBeUndefined();
  });

  it("matches short entries only when they are marked as whole messages", () => {
    const lookup = createEnglishMessageLookup(new Map([
      ["缺少 {0}", "Missing (label) {0}"],
      ["message\u0004图层 {0}", "Layer {0}"]
    ]));
    expect(lookup("图层 5")).toBe("Layer 5");
    expect(lookup("缺少 Res.xml")).toBeUndefined();
  });

  it("splits composed messages only when the part after the mark is understood", () => {
    const lookup = createEnglishMessageLookup(new Map([
      ["message\u0004{0}：{1}", "{0}: {1}"],
      ["message\u0004图层 {0}", "Layer {0}"],
      ["文件已损坏。", "The file is damaged."]
    ]));
    expect(lookup("合同.ofd：文件已损坏。")).toBe("合同.ofd: The file is damaged.");
    expect(lookup("6.2：Doc_0/Page.xml：图层 5")).toBe("6.2: Doc_0/Page.xml: Layer 5");
    expect(lookup("备注：尚未翻译的说明")).toBeUndefined();
  });

  it("translates joined messages line by line", () => {
    const lookup = createEnglishMessageLookup(new Map([["文件已损坏。", "The file is damaged."], ["缺少必填元素。", "A required element is missing."]]));
    expect(lookup("文件已损坏。\n缺少必填元素。")).toBe("The file is damaged.\nA required element is missing.");
    expect(lookup("甲\n乙")).toBeUndefined();
  });

  it("translates a list joined with semicolons only when every part is understood", () => {
    const lookup = createEnglishMessageLookup(new Map([["message\u0004{0}：{1}", "{0}: {1}"], ["文件已损坏。", "The file is damaged."]]));
    expect(lookup("A3：文件已损坏。；B3：文件已损坏。")).toBe("A3: The file is damaged.; B3: The file is damaged.");
    expect(lookup("文件已损坏。；未知")).toBeUndefined();
  });

  it("prefers marked entries that start with text over those that start with a value", () => {
    const lookup = createEnglishMessageLookup(new Map([["message\u0004{0}第 {1} 行的{2}", "{2} in row {1} of {0}"], ["message\u0004请填写{0}。", "Enter {0}."]]));
    expect(lookup("请填写甲第 1 行的乙。")).toBe("Enter 乙 in row 1 of 甲.");
  });
});
