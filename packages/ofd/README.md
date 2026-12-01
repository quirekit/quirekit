# `@quirekit/ofd`

English | [简体中文](https://github.com/quirekit/quirekit/blob/main/packages/ofd/README.zh-CN.md)

[OFD Documentation](https://ofd.quirekit.com/en/) · [Live OFD Demo](https://quirekit.com/#try-ofd) · [QuireKit](https://quirekit.com) · [GitHub](https://github.com/quirekit/quirekit)

A standalone OFD library for browsers and Node.js. Its root entry provides authoring,
`/preservation` provides source-preserving reading and limited editing, and `/security`
verifies signatures. It
does not depend on QuireKit's editor, renderer, DOM, filesystem, or network
runtime.

The application supplies `fontBytes`, containing a font that covers the text below.

```ts
import { OFDDocument } from "@quirekit/ofd";

const document = OFDDocument.create({
  metadata: {
    title: "Example",
    creator: "My application"
  }
});
const font = document.embedFont(fontBytes, {
  fontName: "Noto Sans CJK SC"
});
const page = document.addPage({ width: 210, height: 297 });

page.drawText("你好 OFD", {
  boundary: { x: 20, y: 20, width: 80, height: 8 },
  font,
  size: 5,
  origin: { x: 0, y: 5 }
});

const ofdBytes = await document.save();
```

The writer returns a `Uint8Array`, so the same API can be saved with Node.js,
downloaded as a browser `Blob`, uploaded, or passed to another package.

## Design

- OFD coordinates and page dimensions use millimetres.
- Text placement is explicit. Multi-codepoint `TextCode` values require
  `DeltaX` or `DeltaY` so native readers do not collapse glyphs.
- `drawText()` uses `fontkit` to derive varied code-point advances from
  embedded font bytes when `codes` are omitted. `createOFDTextCode()` and
  explicit shaped placement remain available for ligatures, RTL, vertical
  text, and other complex runs.
- Font and image bytes are supplied by the caller. The package never scans
  installed fonts or fetches URLs.
- ZIP assembly uses `fflate`; stable SHA-256 resource identities use
  `@noble/hashes`; embedded-font metrics use `fontkit`.
- XML, package paths, IDs, and OFD reference ordering remain writer-owned
  because they are standard invariants rather than generic utility work.
- Optional signing, timestamp, and encryption operations are represented by
  provider contracts so private keys and remote services stay application-owned.

QuireKit display-list export lives separately in `@quirekit/ofd-renderer`.

## Preserve existing files

```ts
import { openOFDSource } from "@quirekit/ofd/preservation";

const source = openOFDSource(ofdBytes);
const unchanged = source.save(); // An independent copy of the exact original ZIP.
const first = source.objects[0];
if (first?.editable) {
  const changed = source.withBoundaries([
    { key: first.key, boundary: { ...first.boundary, x: first.boundary.x + 5 } }
  ]);
  const plan = changed.planSave();
  const output = changed.save();
}
```

The preservation entry reads namespace-aware UTF-8, UTF-16, and declared GB 18030 documents and pages, retaining
original ZIP bytes, unknown XML, attachments, and resources. `apply()` supports
`set-boundary`, `set-geometry`, and `set-text-code`, with atomic assignments to distinct
fields of the same object. Object metadata includes the effective `ctm`, `transformable`,
`transformRestrictions`, and positioned `text` data. TextCode reading supports Unicode,
OFD hexadecimal escapes, compact displacement queues, and inherited origins.
Text can be cleared to an empty TextCode and edited again after saving and reopening.
Paired empty tags, self-closing tags, comments, and CDATA retain their lexical content.
Text replacement accepts the existing `OFDTextCode` type. The caller supplies character
placement and owns font glyph coverage. Complete one-to-one CGTransform mappings appear
in `text.glyphs`. Changing mapped text requires `glyphs` for that TextCode in the
`set-text-code` operation. Complex mappings, explicit clipping and image borders report
their corresponding capability restrictions.
Net edits patch target attributes or character data in original source coordinates.
Other entry payloads remain identical, while new ZIP compression and metadata may differ.
Restoring all original fields restores the original complete ZIP. Signed containers are
read-only by default (`signatureLocked`) with `present-unverified` status. After host confirmation,
`source.releaseSignatures()` returns an editable working revision that keeps the signature list,
descriptions and values byte-for-byte; editing protected files invalidates the signatures, which
verification reports as modified. Versions, edit permissions, and validity periods
also constrain editing. `documentType` exposes the root DocType declaration, not a conformance
result. Containers declared as `OFD-A` are read-only, including page, resource and CustomTags
changes on empty pages. Unmodified saves still return the original complete ZIP bytes.
After host confirmation, `source.releaseArchive()` returns an ordinary `OFD` working revision.
The original source and its saved bytes remain unchanged; only the root DocType in `OFD.xml`
changes, preserving object identities, resources, semantics and opaque entries. Ordinary OFD
is a no-op; independent signature, permission, validity and version restrictions still reject
conversion; call `releaseSignatures()` first for signed files. The API performs no disk or network I/O and does not require a separate file:
browsers can download the working version, while online or disk hosts may save back to the
same location after confirmation.
Ordinary authoring emits `OFD` and accepts the producer through `metadata.creator`; it neither
automatically declares OFD-A nor provides complete archival validation.
Commands, selection, undo, and extension composition are
documented in the editor package. [Editor core](../ofd-editor-core/README.md)

`replace-text-objects` replaces text drawings in one drawing context or inserts
new drawings after a template. It accepts native IDs, source paint templates,
boundaries, sizes and positioned TextCodes. `nextObjectId(documentPath)` considers
document, page and declared-resource IDs, and writes update MaxUnitID together
with the drawings. `set-custom-data` stores namespace-owned business text through
standard CustomTags references. `readCustomData(documentPath, namespace)` reads
that text. Existing other namespaces and resources use their retained archive entries.
Structure and field edits share atomic permission checks and the save baseline.
Identity-only PageBlocks under the same Layer can be associated across wrappers.
Extended groups keep their separate drawing boundaries.
Nonempty `keys` with empty `objects` removes the validated text group and explicitly owned decorations, preserving unrelated drawings. Empty groups with empty insertions remain invalid.

`insert-image` accepts an `anchorKey`, a new numeric `id`, millimetre `boundary` and
PNG/JPEG `data`, atomically adding an ImageObject, PageRes and image payload. The
resource occupies `id + 1` and image data is bounded to 20 MiB. `insert-grid` accepts
the same source anchor, ID and bounds with `rows` and `columns` to create a native
grid PathObject. Ordered structural operations can reference anchors created earlier
in the same transaction. Business text uses CDATA, preserving JSON, XML special
characters and embedded CDATA terminators on readback.

`set-grid({ key, boundary, rowHeights, columnWidths })` updates the geometry of an untransformed,
editable PathObject. Positive millimetre tracks must sum to its bounds, with at most 100 rows and 20 columns.
Native IDs, paint and neighbouring XML remain intact. Opaque or ambiguous path data, clipping, duplicate
assignments and conflicting field writes are rejected. This format operation does not interpret table semantics.

`replace-rectangles` replaces an explicitly owned `keys` set with `rectangles` before `anchorKey`, emitting
standard opaque RGB PathObjects while retaining the anchor, text and unrelated XML. Existing rectangle IDs can
be reused; new IDs must be free. Cross-context drawings, duplicate identities, conflicting field writes and invalid
paint/dimensions reject atomically. An empty list removes the previous rectangles. The format library owns drawing
replacement; the editor core owns cell identity and appearance semantics.

`hasDocumentFont(documentPath, id)` checks document-wide font declarations, excluding page-local references, for validating shared font defaults.

`replace-strokes({ anchorKey, keys, paths })` replaces explicitly owned strokes after an anchor. Each path supplies an `id`,
millimetre `boundary`, paired move/line `commands`, positive `width`, opaque RGB `color` and a `dash` array.
It writes standard unfilled PathObjects with Butt caps and Miter joins. Empty paths remove owned drawings; IDs can be reused.
Targets must share one drawing context, and invalid requests fail atomically. `source.readStrokePath(key)` reads only directly
expressed simple lines without guessing inherited paint, transforms, transparency, gradients or unknown semantics.
Optional `set-grid.stroke` disables grid paint while retaining geometry and identity; omission preserves the existing Stroke.

`embed-font` accepts `documentPath`, a new numeric `id`, font `name` and complete `data`,
adding an independent document font resource. Replacement text objects accept `fontId`
and complete `glyphs`, so a transaction can embed a font before writing its text usage.
Existing fonts and unrelated entries retain their bytes. Verification follows repeated
document and page resource links for all declared font and drawing resources.

## Read fixed-layout scenes

```ts
import { readOFDScene } from "@quirekit/ofd/scene";

const scene = readOFDScene(source);
const firstPage = scene.pages[0];
const compatibility = scene.diagnostics;
```

Scenes resolve physical dimensions, resource locations, templates, paths, positioned
text, glyph mappings, images, and composite graphics. Coordinates use OFD millimetres,
and resource bytes are independent copies. Basic RGB/gray paints and filled-path clips
have explicit display data. Content beyond the supported coverage produces diagnostics.
Anonymous external drawings remain source-preserved and previewable, but are excluded
from the `objects` editing index; reading never inserts synthetic IDs. An unresolved
colour-space reference can be previewed as RGB only when it has an explicit three-byte
integer value, no palette index and no document default colour space, with a diagnostic.
Compatibility display neither repairs the original nor expands editing permissions,
and does not certify full standards conformance.
Seal appearances support PNG, JPEG and single-page embedded OFD from SES 1/4/5,
respecting each StampAnnot's page, boundary and local clip. Embedded resources and
editing identities are isolated; unsupported or damaged appearances produce diagnostics.
Showing an appearance is not a verification result; see the next section. Signed source bytes stay untouched.
The independent view package owns browser interaction and glyph-outline painting.
Full conformance validation belongs to subsequent standards coverage. [OFD view](../ofd-editor-view/README.md)

## Verify signatures

```ts
import { createOFDCryptoAlgorithms, verifyOFDSignatures } from "@quirekit/ofd/security";

const report = await verifyOFDSignatures(bytes, {
  // Optional: register or replace algorithms; the host's chain, revocation and timestamp policy.
  algorithms: createOFDCryptoAlgorithms({ digests: [], verifiers: [] }),
  checkCertificate: async ({ certificate }) => ({ trusted: await myTrustStore.accepts(certificate.der) })
});
for (const signature of report.signatures) console.log(signature.id, signature.status, signature.changes);
```

Following GB/T 33190 chapter 18 and GM/T 0099, verification recomputes the digest of every
file in `References` and checks the signed value with the signer certificate's public key.
It recognizes GB/T 38540 electronic seals (V4, V5), GM/T 0031 seals (V1) and CMS SignedData
(including GB/T 35275), with built-in SM2/SM3, RSA/SHA-256 and SHA-1/MD5 digests. Results are
`valid`, `modified` (listing changed or missing files) or `unverifiable` (with a reason).
Certificates are parsed, not trusted: trust anchors, chains, revocation and timestamps are
decided by `checkCertificate`, and marked unchecked without it. The input may also be an
`OFDSourceDocument`, to check edits that are not saved yet.

## License

[MIT](./LICENSE.md)
