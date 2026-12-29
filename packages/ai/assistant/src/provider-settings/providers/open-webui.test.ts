import { expect, it } from "vitest";
import { openWebUiApi } from "./open-webui";

it("keeps deployment prefixes and refuses insecure or ambiguous destinations", () => {
  expect(openWebUiApi("10.10.12.10")).toBe("https://10.10.12.10/api");
  expect(openWebUiApi("https://company.test/chat/api/")).toBe("https://company.test/chat/api");
  for (const url of ["http://company.test", "https://user@company.test", "https://company.test/?x", ""]) expect(openWebUiApi(url)).toBe("");
});

it("limits extension HTTP support to local addresses", () => {
  expect(openWebUiApi("http://10.10.12.10", true)).toBe("http://10.10.12.10/api");
  expect(openWebUiApi("http://external.example", true)).toBe("");
});
