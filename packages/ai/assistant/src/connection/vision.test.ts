import { expect, it } from "vitest";
import { quireAiModelVision } from "./vision";

it("follows the stated capability, otherwise the model family", () => {
  expect(quireAiModelVision({ model: "deepseek-chat" })).toBe(false);
  expect(quireAiModelVision({ model: "qwen-vl-max" })).toBe(true);
  expect(quireAiModelVision({ model: "qwen3.7-plus" })).toBe(true);
  expect(quireAiModelVision({ model: "deepseek-flash" })).toBe(true);
  expect(quireAiModelVision({ model: "mimo-v2.5-pro" })).toBe(false);
  expect(quireAiModelVision({ model: "gpt-4o-mini" })).toBe(true);
  expect(quireAiModelVision({ model: "o3" })).toBe(true);
  expect(quireAiModelVision({ model: "glm-4.5v" })).toBe(true);
  expect(quireAiModelVision({ model: "deepseek-chat", vision: true })).toBe(true);
  expect(quireAiModelVision({ model: "gpt-4o", vision: false })).toBe(false);
});
