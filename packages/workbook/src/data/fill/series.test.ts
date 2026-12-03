import { expect, it } from "vitest";
import { workbookFillSeries } from "./series";

it.each([
  { samples: ["Friday"], position: 1, expected: "Saturday" },
  { samples: ["Sun"], position: 1, expected: "Mon" },
  { samples: ["Saturday", "Monday"], position: 2, expected: "Wednesday" },
  { samples: ["Sunday", "Saturday"], position: 2, expected: "Friday" },
  { samples: ["星期一"], position: -1, expected: "星期日" },
  { samples: ["六"], position: 2, expected: "一" },
  { samples: ["Nov"], position: 2, expected: "Jan" },
  { samples: ["NOVEMBER"], position: 2, expected: "JANUARY" },
  { samples: ["november"], position: 2, expected: "january" },
  { samples: ["Oct", "Jan"], position: 2, expected: "Apr" },
  { samples: ["May"], position: 1, expected: "June" },
  { samples: ["May", "Jun"], position: 2, expected: "Jul" },
  { samples: ["十一月"], position: 1, expected: "腊月" },
  { samples: ["十一月"], position: 2, expected: "正月" },
  { samples: ["十二月", "一月"], position: 2, expected: "二月" },
  { samples: ["癸"], position: 1, expected: "甲" },
  { samples: ["亥"], position: 1, expected: "子" },
  { samples: ["Jan", "feb"], position: 2, expected: "Feb" },
  { samples: ["Jan", "feb"], position: 3, expected: "mar" },
  { samples: ["Jan", "其他", "Mar"], position: 4, expected: "其他" },
  { samples: ["Jan", "其他", "Mar"], position: 5, expected: "Apr" },
  { samples: ["January", "January"], position: 2, expected: "January" },
  { samples: ["Mon", "Wed", "Thu"], position: 3, expected: undefined },
  { samples: ["周五"], position: 1, expected: undefined },
  { samples: ["11月"], position: 2, expected: "13月" },
  { samples: ["第01期", "第03期"], position: 2, expected: "第05期" },
  { samples: ["2026年第01期"], position: 1, expected: "2026年第02期" },
  { samples: ["A01B02"], position: 1, expected: "A01B03" },
  { samples: ["第1期", "第2周"], position: 2, expected: undefined },
  { samples: ["第1期", "第2期", "第4期"], position: 3, expected: undefined },
  { samples: ["A-007"], position: 1, expected: "A-008" }
])("fills $samples at $position", ({ samples, position, expected }) => {
  const series = workbookFillSeries(samples.map(value => ({ kind: "value", value })));
  expect(series?.(position)).toBe(expected);
});

it("leaves mixed formulas and character-formatted text to the normal copy path", () => {
  expect(workbookFillSeries([{ kind: "value", value: "Fri" }, { kind: "formula", formula: "=B2" }])).toBeUndefined();
  expect(workbookFillSeries([{ kind: "value", value: "Fri", textRuns: [{ start: 0, end: 3, style: { bold: true } }] }])).toBeUndefined();
});
