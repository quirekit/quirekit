import { expect, it } from "vitest";
import { hiddenClassicFontCatalog } from "../../local-fonts/session";
import { localFontAction } from "../../local-fonts/choices";
import { classicMountedFontOptions } from "./catalog";
import { classicLogicalFontName } from "./options";

it("projects script lists from mounted metadata without changing document names",() => {
  const mounted = [{family:"Quire Sans",displayName:"轻书黑体",weights:{kind:"discrete",values:[300,400,700]}}] as const;
  const result = classicMountedFontOptions(null,"eastAsia","Quire Sans",mounted,"zh-CN");
  expect(result.label).toBe("轻书黑体");
  expect(classicLogicalFontName(result.value!)).toBe("Quire Sans");
  const listed = result.options.filter(item => item.family.startsWith("Quire Sans"));
  expect(listed.map(item => item.family)).toEqual(["Quire Sans","Quire Sans Light"]);
  expect(listed[1]?.label).toContain("轻书黑体");
  expect(result.options.some(item => item.value === localFontAction)).toBe(false);
});

it("keeps the local catalog action separate from mixed and unavailable choices",() => {
  const mixed = classicMountedFontOptions(null,"latin",null,[],"en",{...hiddenClassicFontCatalog,phase:"prompt"});
  expect(mixed.value).toBeNull();
  expect(mixed.options.some(row => row.value === localFontAction)).toBe(true);
  expect(classicLogicalFontName(localFontAction)).toBeUndefined();
  const original = classicMountedFontOptions(null,"latin","Unknown Font",[],"en");
  expect(classicLogicalFontName(original.value!)).toBe("Unknown Font");
});
