import { strToU8, zipSync } from "fflate";
import { namespace } from "../../preservation/test-support/fixture";

/**
 * Encodes one definite-length test field independently of the production reader.
 * @param tag - ASN.1 tag.
 * @param content - Field bytes.
 * @returns Complete test field.
 */
export function field(tag: number, content: Uint8Array | number[]): Uint8Array {
  const bytes = Uint8Array.from(content);
  const size = bytes.length;
  return Uint8Array.from([
    tag,
    ...(size < 128 ? [size] : size < 256 ? [129, size] : [130, size >> 8, size & 255]),
    ...bytes
  ]);
}

/**
 * @param children - Encoded children.
 * @returns Encoded sequence.
 */
export function sequence(...children: Uint8Array[]): Uint8Array {
  return field(
    48,
    children.flatMap(child => [...child])
  );
}

/**
 * Creates structural test evidence with deliberately empty cryptographic fields, never a valid signature.
 * @param data - Seal image payload.
 * @param type - Declared image type.
 * @param version - SES structural version.
 * @param standalone - Whether the fixture is an explicit seal rather than a signed value.
 * @returns SignedValue-shaped bytes.
 */
export function signedImage(
  data: Uint8Array,
  type = "png",
  version = 4,
  standalone = false
): Uint8Array {
  const integer = field(2, [version]);
  const picture = sequence(
    field(22, strToU8(type)),
    field(4, data),
    field(2, [30]),
    field(2, [20])
  );
  const header = sequence(field(22, strToU8("ES")), integer, field(22, strToU8("Example")));
  const info = sequence(header, field(22, strToU8("EXAMPLE")), sequence(), picture);
  const seal =
    version === 1
      ? sequence(info, sequence())
      : sequence(info, field(4, []), field(6, [42]), field(3, [0]));

  if (standalone) {
    return seal;
  }

  const tbs = sequence(
    integer,
    seal,
    field(24, strToU8("20260101000000Z")),
    field(3, [0]),
    field(22, [])
  );
  return version === 1
    ? sequence(tbs, field(3, [0]))
    : sequence(tbs, field(4, []), field(6, [42]), field(3, [0]));
}

/**
 * Creates a signed two-page package with a nonstandard directory and a relative signature location.
 * @param data - SignedValue payload.
 * @param attributes - StampAnnot placement.
 * @returns Native archive.
 */
export function signatureFixture(
  data: Uint8Array,
  attributes = 'PageRef="1" Boundary="90 8 30 20"'
): Uint8Array {
  const ns = `xmlns="${namespace}"`;
  const xml = {
    "OFD.xml": `<OFD ${ns} Version="1.0"><DocBody><DocRoot>Doc/Document.xml</DocRoot><Signatures>Signatures/List.xml</Signatures></DocBody></OFD>`,
    "Doc/Document.xml": `<Document ${ns}><CommonData><MaxUnitID>4</MaxUnitID><PageArea><PhysicalBox>0 0 210 140</PhysicalBox></PageArea></CommonData><Pages><Page ID="1" BaseLoc="P1.xml"/><Page ID="2" BaseLoc="P2.xml"/></Pages></Document>`,
    "Doc/P1.xml": `<Page ${ns}><Content><Layer ID="3"/></Content></Page>`,
    "Doc/P2.xml": `<Page ${ns}><Content><Layer ID="4"/></Content></Page>`,
    "Signatures/List.xml": `<Signatures ${ns}><Signature ID="s1" BaseLoc="One/Signature.xml"/></Signatures>`,
    "Signatures/One/Signature.xml": `<Signature ${ns}><SignedInfo><StampAnnot ID="s1" ${attributes}/></SignedInfo><SignedValue>../../data/appearance.dat</SignedValue></Signature>`
  };
  return zipSync({
    ...Object.fromEntries(Object.entries(xml).map(([path, value]) => [path, strToU8(value)])),
    "data/appearance.dat": data
  });
}

/** A valid 1 × 1 PNG, used only as fictional appearance data. */
export const testPng = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==",
    "base64"
  )
);
