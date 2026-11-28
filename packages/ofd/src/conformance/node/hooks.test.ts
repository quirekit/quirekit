import { strToU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { referenceEntries, referencePackage } from "../test-support/reference";
import { installConformanceSaveHooks } from "./hooks";
import { loadCachedStandardSchemas } from "./cache";

const pagePath = "Doc_0/Pages/Page_0/Content.xml";
const page = referenceEntries()[pagePath] as string;
const misplacedTemplate = page.replace(`<ofd:Template TemplateID="2" ZOrder="Background"/>`, "")
  .replace("</ofd:Area>", `</ofd:Area><ofd:Template TemplateID="2" ZOrder="Background"/>`);

/** Minimal preservation revision whose page entry is fixed text. */
class FakeRevision {
  /**
   * Creates a revision.
   *
   * @param text - Page entry text.
   * @param modified - Whether the revision differs from its input.
   */
  constructor(readonly text: string, readonly modified: boolean) {}

  /**
   * Derives a revision whose page entry is replaced.
   *
   * @param text - New page entry text.
   * @returns Modified revision.
   */
  apply(text: string): FakeRevision {
    return new FakeRevision(text, true);
  }

  /** @returns Package bytes; only the page entry is meaningful here. */
  save(): Uint8Array {
    return referencePackage({ [pagePath]: this.text });
  }

  /** @returns Entries rewritten since opening. */
  planSave(): { readonly changedEntries: readonly string[] } {
    return { changedEntries: this.modified ? [pagePath] : [] };
  }

  /**
   * Reads one entry.
   *
   * @param path - Entry path.
   * @returns Page bytes for the page entry.
   */
  readEntry(path: string): Uint8Array | undefined {
    return path === pagePath ? strToU8(this.text) : undefined;
  }
}

/** Writer stand-in that saves fixed package bytes. */
class FakeWriter {
  /**
   * Creates a writer.
   *
   * @param bytes - Package to return from `save`.
   */
  constructor(readonly bytes: Uint8Array) {}

  /** @returns The fixed package. */
  async save(): Promise<Uint8Array> {
    return this.bytes;
  }
}

describe.skipIf(!loadCachedStandardSchemas())("conformance save hooks", () => {
  const callbacks: (() => void)[] = [];
  installConformanceSaveHooks({ writer: FakeWriter, source: FakeRevision, afterEach: callback => callbacks.push(callback) });
  const flush = (): void => {
    for (const callback of callbacks) callback();
  };

  it("passes conformant writer output and fails the test that saved a deviation", async () => {
    await new FakeWriter(referencePackage()).save();
    expect(flush).not.toThrow();
    await new FakeWriter(referencePackage({ [pagePath]: misplacedTemplate })).save();
    expect(flush).toThrow("xsd:unexpected-element Page>Template");
    expect(flush).not.toThrow();
  });

  it("blames an edit only for deviations its input did not already have", () => {
    new FakeRevision(page, false).apply(misplacedTemplate).save();
    expect(flush).toThrow("保真层 OFDSourceDocument.save");
    new FakeRevision(misplacedTemplate, false).apply(misplacedTemplate.replace("块", "改")).save();
    expect(flush).not.toThrow();
  });
});
