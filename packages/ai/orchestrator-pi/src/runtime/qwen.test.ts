import { expect, it } from "vitest";
import { qwenRequests } from "./qwen";

const options = { api: "openai-completions" as const, baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelId: "qwen3.7-plus" };

it("marks the cached prefix only for Qwen models on Alibaba Cloud that support it", () => {
  const marked = { compat: { cacheControlFormat: "anthropic" } };
  expect(qwenRequests(options)).toMatchObject({ ...marked, samplingParams: { preserve_thinking: true } });
  expect(qwenRequests({ ...options, baseUrl: "https://maas.qianwenaiapi.com/compatible-mode/v1" })).toMatchObject(marked);
  expect(qwenRequests({ ...options, modelId: "qwen-plus" })).toMatchObject(marked);
  for (const other of [{ modelId: "qwen-max" }, { modelId: "deepseek-flash" }, { baseUrl: "https://api.siliconflow.cn/v1" }, { baseUrl: "/api/ai/profile" }]) {
    expect(qwenRequests({ ...options, ...other })).toEqual({});
  }
});

it("switches thinking with each call, except for models that cannot stop", () => {
  expect(qwenRequests(options)).toMatchObject({ reasoning: true, compat: { thinkingFormat: "qwen" } });
  expect(qwenRequests({ ...options, modelId: "qwen3.7-max-preview" })).toEqual({
    compat: { cacheControlFormat: "anthropic" }, samplingParams: { preserve_thinking: true }
  });
});
