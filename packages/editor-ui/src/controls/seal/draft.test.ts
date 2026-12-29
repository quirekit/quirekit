import { expect, it } from "vitest";
import { createEditorSealDraft, editorSealFields, editorSealTitle, initialEditorSealDraft, updateEditorSealField } from "./draft";

it("keeps the displayed size and basis for each preset while preserving edited identity", () => {
  const draft = initialEditorSealDraft("en");
  const options = editorSealFields(draft, "en");
  expect(options.basis).toMatch(/^Basis: .+/u);
  expect(options.dimensions.map(item => item.label)).toEqual(["Diameter (mm)"]);
  const resized = updateEditorSealField(draft,"width","38.5");
  expect(resized.design).toMatchObject({width:38.5,height:38.5});
  expect(updateEditorSealField(resized,"width","")).toBe(resized);
  const withCode = updateEditorSealField(resized,"code","0012");
  const invoice = createEditorSealDraft("invoice",withCode);
  expect(editorSealFields(invoice, "zh-CN").text.map(item => item.label)).toEqual(["单位名称","横排文字","中心文字","印章编码"]);
  expect(invoice.design).toMatchObject({code:"0012",name:{text:"Sample Studio"}});
  const changed = updateEditorSealField(invoice,"width","39");
  expect(changed.design.height).toBe(invoice.design.height);
  expect(updateEditorSealField(changed,"line","").design).not.toHaveProperty("lines");
  expect(updateEditorSealField(changed,"code","").design).not.toHaveProperty("code");
  const personal = createEditorSealDraft("personal-name",invoice);
  expect(editorSealFields(personal, "en").text.map(item => item.label)).toEqual(["Name"]);
  expect(personal.design).not.toHaveProperty("code");
  expect(updateEditorSealField(personal,"border","1.2").design.border).toBe(1.2);
  expect(editorSealTitle("signature","zh-CN",true)).toBe("编辑签名");
  expect(editorSealTitle("seal","en",false)).toBe("Seal");
});

it("never renders authored text as SVG elements", () => {
  const updated = updateEditorSealField(initialEditorSealDraft("zh-CN"), "name", "<foo>");
  const preview = editorSealFields(updated,"zh-CN").preview;
  expect(preview).toContain("<svg");
  expect(preview).not.toContain("<foo>");
});
