import { expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";
import type { OFDSetCustomDataChange } from "./types";

const namespace = "urn:example:records";
const schema = strToU8(`<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema" targetNamespace="${namespace}"><xs:element name="Data" type="xs:string"/></xs:schema>`);

/** @returns A blank editable OFD with a new business record request. */
async function businessRecord() {
  const document = OFDDocument.create();
  document.addPage({ width: 100, height: 100 });
  const source = openOFDSource(await document.save());
  const change: OFDSetCustomDataChange = { type: "set-custom-data", documentPath: source.pages[0]!.documentPath, namespace, value: "42" };
  return { source, change };
}

it("writes SchemaLoc in Appendix A order, owns schema bytes and retains the reference during payload edits", async () => {
  const { source, change } = await businessRecord();
  const input = schema.slice();
  const written = source.apply([{ ...change, schema: input }]);
  input.fill(0);
  const reopened = openOFDSource(written.save());
  const [tag] = reopened.readCustomTags(change.documentPath);
  expect(tag?.namespace).toBe(namespace);
  expect(reopened.readEntry(tag!.schemaPath!)).toEqual(schema);
  expect(reopened.readCustomData(change.documentPath, namespace)).toBe("42");
  const listPath = Object.keys(unzipSync(reopened.save())).find(path => path.endsWith("/Tags-1.xml"))!;
  expect(strFromU8(reopened.readEntry(listPath)!)).toMatch(/<ofd:SchemaLoc>[^<]+<\/ofd:SchemaLoc><ofd:FileLoc>/u);
  expect(reopened.apply([{ ...change, schema }])).toBe(reopened);
  const edited = reopened.apply([{ ...change, value: "43" }]);
  expect(edited.readEntry(listPath)).toEqual(reopened.readEntry(listPath));
  expect(edited.readCustomTags(change.documentPath)).toEqual([tag]);
});

it("reads external custom XML and relative schemas, then updates its own schema without replacing shared parts", async () => {
  const { source, change } = await businessRecord();
  const written = source.apply([{ ...change, schema }, { ...change, namespace: "urn:external", value: "other" }]);
  const [original, external] = written.readCustomTags(change.documentPath);
  const schemaName = original!.schemaPath!.split("/").at(-1)!;
  const entries = unzipSync(written.save());
  const listPath = Object.keys(entries).find(path => path.endsWith("/Tags-1.xml"))!;
  entries[listPath] = strToU8(strFromU8(entries[listPath]!)
    .replace(`/${original!.schemaPath}`, `./${schemaName}`)
    .replace('NameSpace="urn:external"><ofd:FileLoc>', `NameSpace="urn:external"><ofd:SchemaLoc>${schemaName}</ofd:SchemaLoc><ofd:FileLoc>`));
  const foreignXML = strToU8('<Business xmlns="urn:external"><ObjectRef>123</ObjectRef></Business>');
  entries[external!.filePath] = foreignXML;
  const foreign = openOFDSource(zipSync(entries));
  expect(foreign.readCustomTags(change.documentPath)).toEqual([original, { ...external, schemaPath: original!.schemaPath }]);
  expect(foreign.readEntry(external!.filePath)).toEqual(foreignXML);

  const replacement = strToU8(strFromU8(schema).replace("xs:string", "xs:int"));
  const edited = foreign.apply([{ ...change, schema: replacement }]);
  const [tag, stillShared] = edited.readCustomTags(change.documentPath);
  expect(tag!.schemaPath).not.toBe(original!.schemaPath);
  expect(edited.readEntry(tag!.schemaPath!)).toEqual(replacement);
  expect(edited.readEntry(stillShared!.schemaPath!)).toEqual(schema);
  expect(edited.readEntry(external!.filePath)).toEqual(foreignXML);
  const cleared = openOFDSource(edited.apply([{ ...change, schema: null }]).save());
  expect(cleared.readCustomTags(change.documentPath)[0]).toEqual({ namespace, filePath: original!.filePath });
  expect(cleared.readEntry(stillShared!.schemaPath!)).toEqual(schema);
});

it("rejects an invalid schema without writing the custom payload", async () => {
  const { source, change } = await businessRecord();
  expect(() => source.apply([{ ...change, schema: strToU8("<not-a-schema/>") }])).toThrow(/Schema/u);
  expect(source.modified).toBe(false);
  expect(source.readCustomTags(change.documentPath)).toEqual([]);
});

it("removes the payloads of one namespace prefix and keeps other producers' payloads byte for byte", async () => {
  const doc = OFDDocument.create();
  doc.addPage({ width: 210, height: 297 });
  const opened = openOFDSource(await doc.save()), path = opened.pages[0]!.documentPath;
  const ours = ["https://example.test/app/a/1", "https://example.test/app/b/1"], theirs = "https://other.test/data/1";
  const written = opened.apply([...ours.map(namespace => ({ type: "set-custom-data" as const, documentPath: path, namespace, value: `{"n":"${namespace}"}` })),
    { type: "set-custom-data", documentPath: path, namespace: theirs, value: "keep" }]);
  const kept = openOFDSource(written.apply([{ type: "remove-custom-data", documentPath: path, prefix: "https://example.test/app/" }]).save());
  expect(ours.map(namespace => kept.readCustomData(path, namespace))).toEqual([undefined, undefined]);
  expect(kept.readCustomData(path, theirs)).toBe("keep");
  // With nothing left, the tag list and the Document's reference to it go too.
  const empty = kept.apply([{ type: "remove-custom-data", documentPath: path, prefix: "https://other.test/" }]);
  const bytes = empty.save(), reopened = openOFDSource(bytes);
  expect(reopened.readCustomData(path, theirs)).toBeUndefined();
  const files = unzipSync(bytes);
  expect(strFromU8(files[path]!).includes("CustomTags")).toBe(false);
  expect(Object.keys(files).filter(name => name.includes("CustomData"))).toEqual([]);
  expect(empty.apply([{ type: "remove-custom-data", documentPath: path, prefix: "https://none.test/" }]).save()).toEqual(bytes);
});
