import { expect, it } from "vitest";
import { compileFieldDatePicture, renderFieldDatePicture } from "./index";

const moment = new Date(2026, 10, 3, 14, 5, 7);

it("renders Classic's date and time pictures in local time", () => {
  expect(renderFieldDatePicture("yyyy年M月d日", moment)).toBe("2026年11月3日");
  expect(renderFieldDatePicture("yyyy-MM-dd", moment)).toBe("2026-11-03");
  expect(renderFieldDatePicture("yyyy/M/d", moment)).toBe("2026/11/3");
  expect(renderFieldDatePicture("MMM d, yyyy", moment)).toBe("Nov 3, 2026");
  expect(renderFieldDatePicture("dddd, MMMM d, yyyy", moment)).toBe("Tuesday, November 3, 2026");
  expect(renderFieldDatePicture("HH:mm", moment)).toBe("14:05");
  expect(renderFieldDatePicture("HH:mm:ss", moment)).toBe("14:05:07");
  expect(renderFieldDatePicture("yyyy-MM-dd HH:mm", moment)).toBe("2026-11-03 14:05");
  expect(renderFieldDatePicture("h:mm AM/PM", moment)).toBe("2:05 PM");
  expect(renderFieldDatePicture("h:mm am/pm", new Date(2026, 0, 1, 0, 9))).toBe("12:09 am");
});

it("keeps quoted and unknown characters as text and rejects pictures without a date part", () => {
  expect(renderFieldDatePicture("'Day' d", moment)).toBe("Day 3");
  expect(compileFieldDatePicture("yy.MM")).toEqual([{ kind: "field", value: "yy" }, { kind: "text", value: "." }, { kind: "field", value: "MM" }]);
  expect(compileFieldDatePicture("'unterminated")).toBeUndefined();
  expect(compileFieldDatePicture("ABC")).toBeUndefined();
  expect(compileFieldDatePicture("")).toBeUndefined();
  expect(renderFieldDatePicture("yyyy", new Date(Number.NaN))).toBeUndefined();
});
