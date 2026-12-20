import { describe, expect, it } from "vitest";
import { formatQuireFontFamily, replaceQuireFontFamily } from "./fonts";

describe("CSS font family formatting", () => {
  it("keeps identifiers, generic families and family lists as written", () => {
    expect(formatQuireFontFamily("SimSun")).toBe("SimSun");
    expect(formatQuireFontFamily("仿宋_GB2312")).toBe("仿宋_GB2312");
    expect(formatQuireFontFamily("sans-serif")).toBe("sans-serif");
    expect(formatQuireFontFamily("\"Times New Roman\", serif")).toBe("\"Times New Roman\", serif");
  });

  it("quotes a single family name that is not a CSS identifier", () => {
    expect(formatQuireFontFamily("Times New Roman")).toBe("\"Times New Roman\"");
    expect(formatQuireFontFamily("仿宋_GB2312;仿宋")).toBe("\"仿宋_GB2312;仿宋\"");
    expect(formatQuireFontFamily("3ds Font")).toBe("\"3ds Font\"");
    expect(formatQuireFontFamily("A\\B\"C")).toBe("\"A\\\\B\\\"C\"");
  });

  it("builds a font shorthand the browser can parse for any family name", () => {
    expect(replaceQuireFontFamily("bold 16px serif", "黑体;SimHei")).toBe("bold 16px \"黑体;SimHei\"");
  });
});
