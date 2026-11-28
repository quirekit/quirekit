import { describe, expect, it } from "vitest";
import { sm3 } from "./sm3";

/** @param bytes - Digest. @returns Lowercase hex. */
const hex = (bytes: Uint8Array): string => [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");

describe("SM3", () => {
  it("matches the GB/T 32905 examples", () => {
    expect(hex(sm3(new TextEncoder().encode("abc")))).toBe("66c7f0f462eeedd9d1f2d46bdc10e4e24167c4875cf2f7a2297da02b8f4ba8e0");
    expect(hex(sm3(new TextEncoder().encode("abcd".repeat(16))))).toBe("debe9ff92275b8a138604889c18e5a4d6fdb70e5387e5765293dcba39c0c5732");
  });

  it("pads at block boundaries", () => {
    expect(hex(sm3(new Uint8Array()))).toBe("1ab21d8355cfa17f8e61194831e81a8f22bec8c728fefb747ed035eb5082aa2b");
    const zeros: Record<number, string> = {
      55: "2cdce3d697af3716a9b3cdf068b43e513846e17cc9fd427929aad70165f21dda", 56: "87b81af2b2b22cbdf268e211d012d604892d3c948ff298d61d6c942eee847f86",
      63: "5241dc10cb3c700e46446943d27b971fefa7e88115f866d6f83d502ff1bc06c2", 64: "46b58571be41685c253194d20ec7f82b659cc8c6b753f26d4e9ec85bc91c231e",
      65: "b1f76e2d1d41d6f1bb3b09c09b8219dafbad700df2482220c892be41445a22ff", 1000: "61309912e8d2f178c914f662072a9e2eda315ab9f279f8a50e7063f245f19031"
    };
    for (const [size, digest] of Object.entries(zeros)) expect(hex(sm3(new Uint8Array(Number(size))))).toBe(digest);
  });
});
