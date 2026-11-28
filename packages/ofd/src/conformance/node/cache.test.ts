import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { loadCachedStandardSchemas, schemaRequiredVariable } from "./cache";

describe("standard schema cache", () => {
  const empty = mkdtempSync(join(tmpdir(), "quirekit-xsd-"));
  const previous = process.env[schemaRequiredVariable];

  afterEach(() => {
    if (previous === undefined) delete process.env[schemaRequiredVariable];
    else process.env[schemaRequiredVariable] = previous;
  });
  afterAll(() => rmSync(empty, { recursive: true, force: true }));

  it("treats a missing cache as a skip by default", () => {
    delete process.env[schemaRequiredVariable];
    expect(loadCachedStandardSchemas(empty)).toBeUndefined();
  });

  it("fails on a missing cache when the schemas are required", () => {
    process.env[schemaRequiredVariable] = "1";
    expect(() => loadCachedStandardSchemas(empty)).toThrow(/QUIREKIT_OFD_XSD_REQUIRED=1 要求有标准 XSD/u);
  });
});
