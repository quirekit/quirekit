/**
 * Canonical fingerprints of the GB/T 33190-2016 appendix A schemas (A.1–A.13).
 *
 * The schemas are standard text and are not redistributed with this package;
 * a local copy is installed into a cache and accepted only when every file
 * matches these fingerprints. They were computed from the text extracted from
 * the standard PDF (SHA-256 d0232b4d…7ae8) and agree with an independent
 * third-party transcription once its three local extensions are removed.
 * Appendix A.6 is titled `Definition.xsd` while every include names
 * `Definitions.xsd`; the cache uses the include spelling.
 */
export const standardSchemaFingerprints: Readonly<Record<string, string>> = Object.freeze({
  "Annotation.xsd": "69fa89d82a572827b6bb25f043a590db58f8255676bfc176bef14b451869cdc8",
  "Annotations.xsd": "e00114a220ba732086dedde5a5845dccd6eca77cbdcd2338e5ec453d7d47c57d",
  "Attachments.xsd": "0ac4f3cd2f6e3f8c24127d0c96c563a5ddd61b1416cbc86cf6660f2cde2ca14b",
  "CustomTags.xsd": "55ed4e3b7a69578283c81060cfd6f382da471a24c81729b3df5691c3e2abc9c1",
  "Definitions.xsd": "a5694c15df3b5387aad2a99b17834c2b414adc567257e98eceb7cfd0d0c0999b",
  "Document.xsd": "8316329c923353ef07df0597bbb0487e41232e3b541ab3282093003e70c528f0",
  "Extensions.xsd": "4f4f3a20dfb6c0d08c5acf7eb55cabf6e00997c2972726f3bcb387ab90cd7c17",
  "OFD.xsd": "2feb08a44a92c267056851141ca4b9ea85e7f451c1a5f8dbb088dfe63da038db",
  "Page.xsd": "9e22d5fe362afaa2870785fb3393048a8ca50fa321299ba0940a9bd124a23fab",
  "Res.xsd": "ddbf2d7ccf839937826f4361c79a86e130d02f7b5c08c07482df6021c71ab4f8",
  "Signature.xsd": "701599f71d3ab8e488188310d2560f24b8aaaa9003e2cf2218b97384f8ccbeef",
  "Signatures.xsd": "b1fd026fa4e52d17da1b531f1b6cf21de5b914491bdb13e7f888b873417c1fe5",
  "Version.xsd": "359cb48b60b584c23c82187d82921a16c7272651a237fdcf5cfa73e46595865a"
});

/** Required file names of a complete, fingerprinted appendix. */
export const standardSchemaFileNames: readonly string[] = Object.freeze(Object.keys(standardSchemaFingerprints));

/** Root schema for each part root element defined by the appendix. */
export const schemaByRootElement: Readonly<Record<string, string>> = Object.freeze({
  OFD: "OFD.xsd",
  Document: "Document.xsd",
  Page: "Page.xsd",
  Res: "Res.xsd",
  Annotations: "Annotations.xsd",
  PageAnnot: "Annotation.xsd",
  Signatures: "Signatures.xsd",
  Signature: "Signature.xsd",
  CustomTags: "CustomTags.xsd",
  Extensions: "Extensions.xsd",
  Attachments: "Attachments.xsd",
  DocVersion: "Version.xsd"
});

/**
 * Third-party transcription used by the installer when no local copy is given.
 * Apache-2.0; pinned so the download is reproducible. Its copy of
 * `Definitions.xsd`, `Page.xsd` and `Signature.xsd` carries local extensions
 * (`AttachID` as `xs:string`, `Clips@TransFlag`, extra `CheckMethod` values),
 * which the installer removes before checking fingerprints.
 */
export const upstreamSchemaSource = Object.freeze({
  repository: "https://github.com/zc310/ofd",
  commit: "b4255b7d54241a664ef1ee3827ca4fd6df89bc51",
  directory: "internal/schema/xsd",
  license: "Apache-2.0"
});
