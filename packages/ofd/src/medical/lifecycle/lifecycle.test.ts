import { expect, it, vi } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openOFDSource } from "../../preservation/source";
import {
  appendOFDMedicalNote,
  collectOFDMedicalDocuments,
  decryptAndArchiveOFDMedicalDocument,
  searchOFDMedicalDocument,
  inspectOFDMedicalDocument,
  issueOFDMedicalDocument,
  openOFDMedicalCollection,
  reviseOFDMedicalDocument
} from "../index";
import { identity, makePaper, makeService } from "../testing/fixture";

it("adds two notes on the same page and preserves each protected file and signature", async () => {
  const service = await makeService();
  const original = await issueOFDMedicalDocument({ paper: await makePaper(), identity }, service);
  const pageId = openOFDSource(original.bytes).pages[0]!.id;
  const note = {
    pageId,
    boundary: { x: 10, y: 12, width: 5, height: 5 },
    author: "合成人员",
    time: identity.modifiedAt,
    reason: "合成核对",
    text: "第一条"
  };
  const first = await appendOFDMedicalNote(original.bytes, note, service);
  const second = await appendOFDMedicalNote(first.bytes, { ...note, text: "第二条" }, service);
  expect(second.inspection.signatures.signatures.map((s) => s.status)).toEqual(["valid", "valid", "valid"]);
  const altered = unzipSync(second.bytes);
  const list = "Doc_0/Signs/Signatures.xml";
  altered[list] = strToU8(strFromU8(altered[list]!).replace(/<ofd:Signature\s[^>]*ID="s001"[^>]*\/\s*>/u, ""));
  const shortened = await inspectOFDMedicalDocument(zipSync(altered), service);
  expect(shortened.findings.map((f) => f.code)).toContain("signature-index");
  const hits = await searchOFDMedicalDocument(second.bytes, "第二条", service);
  expect(hits.hits).toMatchObject([{ kind: "annotation", pageId, boundary: note.boundary }]);
  const source = openOFDSource(second.bytes);
  expect(source.readAnnotations("Doc_0/Document.xml").map((a) => [a.parameters.NoteID, a.remark])).toEqual([
    ["note-1", "第一条"],
    ["note-2", "第二条"]
  ]);
  const files = unzipSync(original.bytes),
    changed = unzipSync(second.bytes);
  for (const path of Object.keys(files).filter(
    (p) => !p.endsWith("/Signatures.xml") && !p.endsWith("/Annotations.xml")
  ))
    expect(changed[path]).toEqual(files[path]);
  await expect(
    appendOFDMedicalNote(first.bytes, { ...note, boundary: { ...note.boundary, x: 100 } }, service)
  ).rejects.toThrow("原页");
});

it("keeps corrected editions, rejects mismatched people and validates every collection manifest against signed originals", async () => {
  const service = await makeService(),
    paper = await makePaper();
  const original = await issueOFDMedicalDocument({ paper, identity }, service);
  const corrected = await reviseOFDMedicalDocument(
    original.bytes,
    { paper, identity: { ...identity, revision: "2" } },
    service
  );
  const source = openOFDSource(corrected.bytes);
  const previous = source.readEntry(source.attachments[0]!.path!)!;
  expect((await inspectOFDMedicalDocument(previous, service)).digest).toBe(original.inspection.digest);
  await expect(
    reviseOFDMedicalDocument(
      original.bytes,
      { paper, identity: { ...identity, revision: "2", patientId: "someone-else" } },
      service
    )
  ).rejects.toThrow("同一病历");
  const collection = await collectOFDMedicalDocuments([original.bytes, corrected.bytes], service);
  expect((await openOFDMedicalCollection(collection, service)).map((d) => d.inspection.identity!.revision)).toEqual([
    "1",
    "2"
  ]);
  await expect(openOFDMedicalCollection(collection, service, "wrong")).rejects.toThrow("文档集摘要");
  const entries = unzipSync(collection);
  entries["Manifest.json"] = strToU8(
    strFromU8(entries["Manifest.json"]!).replace('"patientId":"P-1"', '"patientId":"P-2"')
  );
  await expect(openOFDMedicalCollection(zipSync(entries), service)).rejects.toThrow("关联");
  const other = await issueOFDMedicalDocument({ paper, identity: { ...identity, patientId: "P-2" } }, service);
  await expect(collectOFDMedicalDocuments([original.bytes, other.bytes], service)).rejects.toThrow("患者");
});

it("requires the approved plaintext, patient and digest before any archive write", async () => {
  const service = await makeService(),
    original = await issueOFDMedicalDocument({ identity, paper: await makePaper() }, service);
  const expected = {
    institutionId: identity.institutionId,
    documentId: identity.documentId,
    revision: identity.revision,
    encounterId: identity.encounterId,
    patientId: identity.patientId,
    digest: original.inspection.digest
  };
  const store = vi.fn(async () => ({ ...expected, archivedAt: identity.modifiedAt, archiveId: "SYN-ARCH" }));
  const transport = Uint8Array.of(17);
  await expect(
    decryptAndArchiveOFDMedicalDocument(transport, expected, async () => transport, service, store)
  ).rejects.toThrow("摘要");
  await expect(
    decryptAndArchiveOFDMedicalDocument(
      transport,
      { ...expected, encounterId: "other" },
      async () => original.bytes,
      service,
      store
    )
  ).rejects.toThrow("清单");
  expect(store).not.toHaveBeenCalled();
  expect(
    (await decryptAndArchiveOFDMedicalDocument(transport, expected, async () => original.bytes, service, store))
      .archiveId
  ).toBe("SYN-ARCH");
});
