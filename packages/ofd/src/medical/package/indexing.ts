import type { OFDSourceDocument } from "../../preservation/source";
import { ofdNamespace } from "../../preservation/xml/parse";
import { ofdXmlElement as e, renderOFDXmlDocument } from "../../xml";
import type { OFDMedicalIdentity } from "../types";

/** Namespace of the portable paper-text index for a clinical revision. */
export const medicalIndexNamespace = "urn:quirekit:ofd:medical-paper-index:1";

/**
 * @param source - Settled paper before signing.
 * @param entries - Entries to receive the medical index.
 * @param identity - Revision metadata.
 * @returns Whether this paper contains indexable text.
 */
export function indexMedicalPaper(
  source: OFDSourceDocument,
  entries: Map<string, Uint8Array>,
  identity: OFDMedicalIdentity
): boolean {
  const texts = [];
  for (const object of source.objects) {
    const text = object.text?.codes.map((c) => c.text).join("");
    if (!text?.trim()) continue;
    texts.push(e("Text", { PageRef: object.pageId, ObjectRef: object.id }, [text]));
  }
  if (!texts.length) return false;
  const encoder = new TextEncoder(),
    list = e("ofd:CustomTags", { "xmlns:ofd": ofdNamespace }, [
      e("ofd:CustomTag", { NameSpace: medicalIndexNamespace }, [e("ofd:FileLoc", {}, ["MedicalIndex.xml"])])
    ]);
  entries.set("Doc_0/Tags/CustomTags.xml", encoder.encode(renderOFDXmlDocument(list)));
  entries.set(
    "Doc_0/Tags/MedicalIndex.xml",
    encoder.encode(
      renderOFDXmlDocument(
        e(
          "MedicalIndex",
          {
            xmlns: medicalIndexNamespace,
            Version: "1",
            DocumentID: identity.documentId,
            Revision: identity.revision,
            CreatedAt: identity.createdAt,
            ModifiedAt: identity.modifiedAt,
            Author: identity.author,
            DocumentCode: identity.documentCode,
            Confidentiality: identity.confidentiality
          },
          [
            e(
              "Keywords",
              {},
              identity.keywords.map((k) => e("Keyword", {}, [k]))
            ),
            ...texts
          ]
        )
      )
    )
  );
  return true;
}
