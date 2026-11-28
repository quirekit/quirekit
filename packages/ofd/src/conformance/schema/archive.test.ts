import { describe, expect, it } from "vitest";
import { loadCachedStandardSchemaFiles } from "../node/cache";
import { inspectOFDConformance } from "../package/inspect";
import { referenceEntries, zipEntries } from "../test-support/reference";
import { compileStandardArchiveSchemas, compileStandardSchemas } from "./set";

const files = loadCachedStandardSchemaFiles();

describe.skipIf(!files)("GB/T 42133 archive schema declarations", () => {
  it("applies only the archive DocType and false image interpolation without weakening the base appendix", () => {
    const base = compileStandardSchemas(files!), archive = compileStandardArchiveSchemas(files!);
    const entries = referenceEntries(), path = "Doc_0/Pages/Page_0/Content.xml";
    const plain = zipEntries(entries);
    expect(inspectOFDConformance(plain, base).issues).toEqual([]);
    expect(inspectOFDConformance(plain, archive).issues.some(issue => issue.context.endsWith("@DocType"))).toBe(true);

    entries["OFD.xml"] = String(entries["OFD.xml"]).replace('DocType="OFD"', 'DocType="OFD-A"');
    const before = String(entries[path]);
    entries[path] = before.replace('ResourceID="6"/>', 'ResourceID="6" Interpolate="0"/>');
    expect(inspectOFDConformance(zipEntries(entries), archive).issues).toEqual([]);
    expect(inspectOFDConformance(zipEntries(entries), base).issues.some(issue => issue.context.endsWith("@Interpolate"))).toBe(true);

    entries[path] = before.replace('ResourceID="6"/>', 'ResourceID="6" Interpolate="true" Arbitrary="false"/>');
    const rejected = inspectOFDConformance(zipEntries(entries), archive).issues;
    expect(rejected.some(issue => issue.context.endsWith("@Interpolate"))).toBe(true);
    expect(rejected.some(issue => issue.context.endsWith("@Arbitrary"))).toBe(true);
  });

  it("rejects supplied XSD whose declarations differ from the downloaded appendix", () => {
    const changed = new Map(files!);
    changed.set("OFD.xsd", changed.get("OFD.xsd")!.replace('fixed="1.0"', 'fixed="9.0"'));
    expect(() => compileStandardArchiveSchemas(changed)).toThrow(/OFD\.xsd 与标准附录 A/u);
  });
});
