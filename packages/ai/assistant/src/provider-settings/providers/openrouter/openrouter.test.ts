import { describe, expect, it, vi } from "vitest";
import { exchangeOpenRouterCode, openRouterSignInUrl, readOpenRouterCallback } from "./flow";
import { pkceChallenge } from "./pkce";

describe("OpenRouter sign-in", () => {
  it("makes the S256 challenge of a verifier", async () => {
    // Expected value from `openssl dgst -sha256 -binary | base64`, made URL-safe without padding.
    expect(await pkceChallenge("dBjftJeZ4CVP-mJ92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("ngF5GsXcbwljx6u133FFr3Xht9xooA_DuaX_3QwODtc");
  });

  it("asks for a key labelled QuireKit and returns to the given page", () => {
    const url = new URL(openRouterSignInUrl("http://localhost:5192/", "challenge", "state-1"));
    expect(url.origin + url.pathname).toBe("https://openrouter.ai/auth");
    expect(Object.fromEntries(url.searchParams)).toEqual({ callback_url: "http://localhost:5192/", code_challenge: "challenge",
      code_challenge_method: "S256", state: "state-1", key_label: "QuireKit" });
  });

  it("reads the code from the returned page and refuses another sign-in's state", () => {
    expect(readOpenRouterCallback("http://localhost:5192/?code=abc&state=s1", "s1")).toBe("abc");
    expect(() => readOpenRouterCallback("http://localhost:5192/?code=abc&state=other", "s1")).toThrow(/校验值/);
    expect(() => readOpenRouterCallback("http://localhost:5192/?error=access_denied", "s1")).toThrow(/没有授权/);
  });

  it("exchanges the code with the verifier for a key, and names a refused code", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ key: "sk-or-v1-x" })));
    expect(await exchangeOpenRouterCode("abc", "verifier", fetch)).toBe("sk-or-v1-x");
    expect(fetch).toHaveBeenCalledWith("https://openrouter.ai/api/v1/auth/keys", expect.objectContaining({
      method: "POST", body: JSON.stringify({ code: "abc", code_verifier: "verifier", code_challenge_method: "S256" }) }));
    await expect(exchangeOpenRouterCode("abc", "verifier", vi.fn(async () => new Response("{}", { status: 403 })))).rejects.toThrow(/过期/);
  });
});
