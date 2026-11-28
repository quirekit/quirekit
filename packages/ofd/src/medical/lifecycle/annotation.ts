import { readSourceArchive } from "../../preservation/archive";
import { OFDSourceDocument } from "../../preservation/source";
import { ofdNamespace, parseSourceXml, sourceChild } from "../../preservation/xml/parse";
import { ofdXmlElement as e, renderOFDXmlDocument } from "../../xml";
import { inspectOFDMedicalDocument } from "../inspect";
import { signMedicalCandidate } from "../issue";
import { medicalInstant, medicalText } from "../package/identity";
import { medicalAnnotations, medicalDocument, packMedical } from "../package/layout";
import { noteCapacity } from "../package/paper";
import type { OFDMedicalDelivery, OFDMedicalNote, OFDMedicalSigningService } from "../types";

/**
 * Appends an authorized clinical note in native OFD annotations and signs the new edition, preserving all earlier signed bytes.
 * @param input - Exact bytes of the verified previous edition.
 * @param note - Authorized page anchor, author, reason and text.
 * @param service - Institution's amendment signer and verifier.
 * @param signal - Optional cancellation.
 * @returns Independently verifiable new edition. The caller retains its original.
 */
export async function appendOFDMedicalNote(
  input: Uint8Array,
  note: OFDMedicalNote,
  service: OFDMedicalSigningService,
  signal?: AbortSignal
): Promise<OFDMedicalDelivery> {
  const bytes = new Uint8Array(input),
    data = structuredClone(note);
  const inspected = await inspectOFDMedicalDocument(bytes, { checkCertificate: service.checkCertificate });
  signal?.throwIfAborted();
  if (inspected.status !== "verified" || !inspected.identity) throw new Error("只有已核验、支持加注的病历原件可加签。");
  const source = OFDSourceDocument.open(bytes),
    page = source.pages.find((item) => item.id === data.pageId);
  const box = data.boundary,
    area = page && source.getPageArea(page.path)?.physicalBox;
  if (!source.permissions(medicalDocument).annot || !source.permissions(medicalDocument).signature)
    throw new Error("文件权限不允许本次加注或加签。");
  if (
    !area ||
    !box ||
    ![box.x, box.y, box.width, box.height].every(Number.isFinite) ||
    box.width <= 0 ||
    box.height <= 0 ||
    box.x < area.x ||
    box.y < area.y ||
    box.x + box.width > area.x + area.width ||
    box.y + box.height > area.y + area.height
  )
    throw new Error("加注位置必须在指定原页内。");
  if (![data.author, data.reason, data.text].every(medicalText) || !medicalInstant(data.time))
    throw new Error("请输入加注人、原因、正文及带时区的记录时间。");
  const entries = readSourceArchive(bytes, {}),
    prior = source.readAnnotations(medicalDocument);
  const time = Date.parse(data.time);
  if (
    time < Date.parse(inspected.identity.modifiedAt) ||
    prior.some((n) => n.parameters.Time && time < Date.parse(n.parameters.Time))
  )
    throw new Error("加注时间应在原修订及已有加注之后。");
  if (prior.some((item) => item.subtype !== "MedicalNote" || !item.boundary))
    throw new Error("此加注类型需要来源机构处理。");
  const doc = parseSourceXml(entries.get(medicalDocument)!, medicalDocument).root;
  const maximum = Number(sourceChild(sourceChild(doc, "CommonData")!, "MaxUnitID")!.text);
  // Previous page files remain signed. A fresh cumulative file receives new native IDs while the clinical note IDs remain stable.
  let next = maximum - noteCapacity + 1;
  for (const [path, value] of entries) {
    if (!/^Doc_0\/Annots\/Annot_\d+\.xml$/u.test(path)) continue;
    const root = parseSourceXml(value, path).root;
    for (const node of root.children) next = Math.max(next, Number(node.attributes.get("ID")?.value) + 2);
  }
  const ordinal = inspected.signatures.signatures.length;
  const notes = prior
    .filter((item) => item.pageId === data.pageId)
    .map((item) => ({
      author: item.creator!,
      time: item.parameters.Time!,
      reason: item.parameters.Reason!,
      text: item.remark!,
      boundary: item.boundary!,
      key: item.parameters.NoteID!
    }));
  notes.push({ ...data, key: "note-" + ordinal });
  if (next + 2 * notes.length - 1 > maximum) throw new Error("签前预留的加注编号已用完，须建立关联新版本。");
  const encoder = new TextEncoder();
  const file = "Annot_" + ordinal + ".xml";
  const body = notes.map((item) => {
    const id = next++;
    const { x, y, width, height } = item.boundary;
    return e(
      "ofd:Annot",
      {
        ID: id,
        Type: "Highlight",
        Subtype: "MedicalNote",
        Creator: item.author,
        LastModDate: item.time.slice(0, 10),
        ReadOnly: true,
        Print: true
      },
      [
        e("ofd:Remark", {}, [item.text]),
        e(
          "ofd:Parameters",
          {},
          Object.entries({ NoteID: item.key, Reason: item.reason, Time: item.time }).map(([Name, value]) =>
            e("ofd:Parameter", { Name }, [value])
          )
        ),
        e("ofd:Appearance", { Boundary: [x, y, width, height].join(" ") }, [
          e(
            "ofd:PathObject",
            { ID: next++, Boundary: [0, 0, width, height].join(" "), Fill: true, Stroke: false, Alpha: 48 },
            [
              e("ofd:FillColor", { Value: "255 205 64" }),
              e("ofd:AbbreviatedData", {}, [
                "M 0 0 L " + width + " 0 L " + width + " " + height + " L 0 " + height + " C"
              ])
            ]
          )
        ])
      ]
    );
  });
  entries.set(
    "Doc_0/Annots/" + file,
    encoder.encode(renderOFDXmlDocument(e("ofd:PageAnnot", { "xmlns:ofd": ofdNamespace }, body)))
  );
  const previous = parseSourceXml(entries.get(medicalAnnotations)!, medicalAnnotations).root;
  const pages = new Map(
    previous.children.map((p) => [p.attributes.get("PageID")!.value, sourceChild(p, "FileLoc")!.text])
  );
  pages.set(data.pageId, file);
  entries.set(
    medicalAnnotations,
    encoder.encode(
      renderOFDXmlDocument(
        e(
          "ofd:Annotations",
          { "xmlns:ofd": ofdNamespace },
          [...pages].map(([PageID, loc]) => e("ofd:Page", { PageID }, [e("ofd:FileLoc", {}, [loc])]))
        )
      )
    )
  );
  return signMedicalCandidate(packMedical(entries), inspected.identity, service, signal);
}
