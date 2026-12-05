import { describe, expect, it } from "vitest";
import { classifyProviderFailure } from "./classify";

describe("classifyProviderFailure", () => {
  it("names rate limits and spent quota", () => {
    expect(classifyProviderFailure("429 Too Many Requests")).toBe("rate-limited");
    expect(classifyProviderFailure("provider_error Rate limit reached for requests")).toBe("rate-limited");
    expect(classifyProviderFailure("Insufficient Balance")).toBe("rate-limited");
    expect(classifyProviderFailure("400 Arrearage: Access denied, please make sure your account is in good standing.")).toBe("rate-limited");
  });

  it("names an exceeded context window", () => {
    expect(classifyProviderFailure("This model's maximum context length is 128000 tokens")).toBe("context-exceeded");
    expect(classifyProviderFailure("prompt is too long: 210000 tokens > 200000 maximum")).toBe("context-exceeded");
  });

  it("leaves other failures as request failures", () => {
    expect(classifyProviderFailure("500 Internal Server Error")).toBe("provider-failed");
    expect(classifyProviderFailure("")).toBe("provider-failed");
  });
});
