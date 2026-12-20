import { afterEach, describe, expect, it, vi } from "vitest";
import { issueQuireKitLicenseKey } from "../issue/issue";
import type { QuireKitProduct } from "../types";
import { runAsQuireKitProduct, runningQuireKitCallers } from "./callers";
import { checkQuireKitLicense, setQuireKitLicense } from "./state";

const { issuer } = vi.hoisted(() => ({ issuer: crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]) as Promise<CryptoKeyPair> }));
vi.mock("../key/public-key", async () => ({
  quireKitIssuerPublicKey: (await crypto.subtle.exportKey("jwk", (await issuer).publicKey)).x!,
  revokedLicenseIds: new Set()
}));

/**
 * Sets a permanent commercial key for the given product lines.
 * @param products - Product lines the key names.
 */
async function license(products: readonly QuireKitProduct[]): Promise<void> {
  const issued = await issueQuireKitLicenseKey((await issuer).privateKey, { licensee: "某公司", plan: "commercial", products, permanent: true });
  setQuireKitLicense(issued.token);
}

afterEach(() => {
  setQuireKitLicense(null);
  vi.restoreAllMocks();
});

describe("product callers", () => {
  it("licenses the DOCX SDK for MD, OFD and Sheets keys only inside their own operations", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    for (const product of ["md", "ofd", "sheets"] as const) {
      await license([product]);
      expect(await checkQuireKitLicense("docx")).toMatchObject({ status: "invalid", reason: "product" });
      expect(await runAsQuireKitProduct(product, () => checkQuireKitLicense("docx"))).toMatchObject({ status: "licensed" });
      expect(await runAsQuireKitProduct("pptx", () => checkQuireKitLicense("docx"))).toMatchObject({ reason: "product" });
    }
  });
  it("keeps Classic covering standalone DOCX use inside and outside other operations", async () => {
    await license(["classic"]);
    expect(await checkQuireKitLicense("docx")).toMatchObject({ status: "licensed" });
    expect(await runAsQuireKitProduct("md", () => checkQuireKitLicense("docx"))).toMatchObject({ status: "licensed" });
  });
  it("ends a caller when its operation settles, also after a failure, and counts nested operations", async () => {
    let release!: () => void;
    const outer = runAsQuireKitProduct("md", () => new Promise<void>((resolve) => { release = resolve; }));
    await expect(runAsQuireKitProduct("md", () => { throw new Error("failed"); })).rejects.toThrow("failed");
    expect(runningQuireKitCallers()).toEqual(["md"]);
    release();
    await outer;
    expect(runningQuireKitCallers()).toEqual([]);
  });
  it("caches checks per caller, so a licensed check inside an operation never answers outside it", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    await license(["md"]);
    expect(await runAsQuireKitProduct("md", () => checkQuireKitLicense("docx"))).toMatchObject({ status: "licensed" });
    expect(await checkQuireKitLicense("docx")).toMatchObject({ reason: "product" });
  });
  it("reads callers when a check starts, before verification awaits", async () => {
    await license(["md"]);
    const check = runAsQuireKitProduct("md", () => { const started = checkQuireKitLicense("docx"); return { started }; });
    const { started } = await check;
    expect(runningQuireKitCallers()).toEqual([]);
    expect(await started).toMatchObject({ status: "licensed" });
  });
});
