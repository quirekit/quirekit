import { strToU8, zipSync } from "fflate";
import { oids } from "../algorithms/oids";
import { sm3 } from "../algorithms/sm3";
import { namespace } from "../../preservation/test-support/fixture";
import { bits, der, ia5, int, octets, oid, seq, set, time, utf8 } from "./der";
import type { TestSigner } from "./keys";

/** How the fixture writes its signed value. */
export type TestSignedValue = "ses" | "cms";

const ns = `xmlns:ofd="${namespace}"`;
const pngHeader = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0);

/** @param bytes - Bytes. @returns Base64 text. */
function base64(bytes: Uint8Array): string { return btoa(String.fromCharCode(...bytes)); }

/** @returns The unsigned files of a one-page document with editable text. */
function documentFiles(): Record<string, string> {
  return {
    "OFD.xml": `<ofd:OFD ${ns} Version="1.0" DocType="OFD"><ofd:DocBody><ofd:DocInfo><ofd:DocID>a</ofd:DocID></ofd:DocInfo><ofd:DocRoot>Doc_0/Document.xml</ofd:DocRoot><ofd:Signatures>Doc_0/Signs/Signatures.xml</ofd:Signatures></ofd:DocBody></ofd:OFD>`,
    "Doc_0/Document.xml": `<ofd:Document ${ns}><ofd:CommonData><ofd:MaxUnitID>4</ofd:MaxUnitID><ofd:PageArea><ofd:PhysicalBox>0 0 210 297</ofd:PhysicalBox></ofd:PageArea><ofd:PublicRes>PublicRes.xml</ofd:PublicRes></ofd:CommonData><ofd:Pages><ofd:Page ID="1" BaseLoc="Pages/Page_0/Content.xml"/></ofd:Pages></ofd:Document>`,
    "Doc_0/PublicRes.xml": `<ofd:Res ${ns} BaseLoc="Res"><ofd:Fonts><ofd:Font ID="2" FontName="宋体"/></ofd:Fonts></ofd:Res>`,
    "Doc_0/Pages/Page_0/Content.xml": `<ofd:Page ${ns}><ofd:Content><ofd:Layer ID="3"><ofd:TextObject ID="4" Boundary="20 20 100 10" Font="2" Size="5"><ofd:TextCode X="0" Y="5">签署正文</ofd:TextCode></ofd:TextObject></ofd:Layer></ofd:Content></ofd:Page>`,
    "Doc_0/Signs/Signatures.xml": `<ofd:Signatures ${ns}><ofd:MaxSignId>1</ofd:MaxSignId><ofd:Signature ID="1" Type="TYPE" BaseLoc="Sign_0/Signature.xml"/></ofd:Signatures>`
  };
}

/** @param signer - Seal maker and signer. @param description - Signature description. @returns GB/T 38540 version 4 signature. */
async function sesValue(signer: TestSigner, description: Uint8Array): Promise<Uint8Array> {
  const info = seq(seq(ia5("ES"), int(4), ia5("QuireKit")), ia5("seal-1"),
    seq(int(1), utf8("测试印章"), int(1), seq(octets(signer.certificate)), time("20260101000000Z"), time("20260101000000Z"), time("20360101000000Z")),
    seq(ia5("png"), octets(pngHeader), int(40), int(40)));
  const seal = seq(info, octets(signer.certificate), oid(signer.algorithm), bits(await signer.sign(info)));
  const tbs = seq(int(4), seal, time("20261115000000Z"), bits(sm3(description)), ia5("/Doc_0/Signs/Sign_0/Signature.xml"));
  return seq(tbs, octets(signer.certificate), oid(signer.algorithm), bits(await signer.sign(tbs)));
}

/** @param signer - Signer. @param description - Signature description. @returns Detached CMS SignedData with signed attributes. */
async function cmsValue(signer: TestSigner, description: Uint8Array): Promise<Uint8Array> {
  const sm2 = signer.algorithm === oids.sm2WithSm3, digestOid = sm2 ? oids.sm3 : oids.sha256;
  const digest = sm2 ? sm3(description) : new Uint8Array(await crypto.subtle.digest("SHA-256", description.slice()));
  const attributes = [seq(oid("1.2.840.113549.1.9.3"), set(oid("1.2.840.113549.1.7.1"))), seq(oid(oids.messageDigest), set(octets(digest)))];
  const signature = await signer.sign(set(...attributes));
  const signerInfo = seq(int(1), seq(seq(), int(sm2 ? 1 : 9)), seq(oid(digestOid)), der(160, ...attributes),
    seq(oid(sm2 ? oids.sm2Sign : oids.rsaEncryption)), octets(signature));
  const data = seq(int(1), set(seq(oid(digestOid))), seq(oid("1.2.840.113549.1.7.1")), der(160, signer.certificate), set(signerInfo));
  return seq(oid(sm2 ? oids.sm2SignedData : oids.signedData), der(160, data));
}

/**
 * Builds the same one-page package without signatures, with an annotation list so protection scopes can be checked.
 * @returns Package bytes.
 */
export function unsignedPackage(): Uint8Array {
  const files = documentFiles();
  delete files["Doc_0/Signs/Signatures.xml"];
  files["OFD.xml"] = files["OFD.xml"]!.replace("<ofd:Signatures>Doc_0/Signs/Signatures.xml</ofd:Signatures>", "");
  files["Doc_0/Document.xml"] = files["Doc_0/Document.xml"]!.replace("</ofd:Pages>", "</ofd:Pages><ofd:Annotations>Annots/Annotations.xml</ofd:Annotations>");
  files["Doc_0/Annots/Annotations.xml"] = `<ofd:Annotations ${ns}><ofd:Page PageID="1"><ofd:FileLoc>Page_0/Annotation.xml</ofd:FileLoc></ofd:Page></ofd:Annotations>`;
  files["Doc_0/Annots/Page_0/Annotation.xml"] = `<ofd:PageAnnot ${ns}/>`;
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])));
}

/**
 * Builds a signed one-page package. The signature protects OFD.xml, the document, its resources and the page.
 * @param signer - Test key. @param format - Signed value encoding. @param checkMethod - Declared References digest method.
 * @returns Package bytes.
 */
export async function signedPackage(signer: TestSigner, format: TestSignedValue = "ses", checkMethod = "1.2.156.10197.1.401"): Promise<Uint8Array> {
  const files = documentFiles();
  files["Doc_0/Signs/Signatures.xml"] = files["Doc_0/Signs/Signatures.xml"]!.replace("TYPE", format === "ses" ? "Seal" : "Sign");
  const protectedPaths = ["OFD.xml", "Doc_0/Document.xml", "Doc_0/PublicRes.xml", "Doc_0/Pages/Page_0/Content.xml"];
  // Digests are always SM3, so a custom CheckMethod name can be mapped back to SM3 by a registered implementation.
  const references = protectedPaths.map(path => `<ofd:Reference FileRef="/${path}"><ofd:CheckValue>${base64(sm3(strToU8(files[path]!)))}</ofd:CheckValue></ofd:Reference>`).join("");
  const description = strToU8(`<ofd:Signature ${ns}><ofd:SignedInfo><ofd:Provider ProviderName="QuireKit 测试"/><ofd:SignatureMethod>${signer.algorithm}</ofd:SignatureMethod><ofd:SignatureDateTime>2026-11-15 00:00:00</ofd:SignatureDateTime><ofd:References CheckMethod="${checkMethod}">${references}</ofd:References><ofd:StampAnnot ID="1" PageRef="1" Boundary="120 200 40 40"/></ofd:SignedInfo><ofd:SignedValue>/Doc_0/Signs/Sign_0/SignedValue.dat</ofd:SignedValue></ofd:Signature>`);
  const value = format === "ses" ? await sesValue(signer, description) : await cmsValue(signer, description);
  return zipSync({ ...Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])),
    "Doc_0/Signs/Sign_0/Signature.xml": description, "Doc_0/Signs/Sign_0/SignedValue.dat": value });
}
