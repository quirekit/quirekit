import { readSourceArchive } from "../../preservation/archive";
import { parseSourceBoundary } from "../../preservation/model/boundary";
import { readSourceBase } from "../../preservation/model/read";
import type { SourceBase } from "../../preservation/model/types";
import { readSourcePageArea } from "../../preservation/page/read";
import { readSourcePermissions } from "../../preservation/permissions/read";
import { sourceChildren } from "../../preservation/xml/parse";
import { oids } from "../algorithms/oids";
import { readCertificate } from "../der/x509";
import { acceptDocumentSeal } from "./response";
import type {
  OFDDocumentSealOptions,
  OFDDocumentSealRequest,
  OFDDocumentSealResult,
  OFDDocumentSealUpload
} from "./types";

/**
 * Resolves a single, unambiguous approved rectangle before releasing any bytes.
 * @param base - Original package and native page order.
 * @param request - Caller placement and cancellation.
 * @returns Transmission snapshot independent of the source used for comparison.
 */
function upload(base: SourceBase, request: OFDDocumentSealRequest): OFDDocumentSealUpload {
  const { document, pageRef, boundary, clip } = request.stamp;
  const bodies = sourceChildren(base.xml.get("OFD.xml")!.root, "DocBody");
  if (
    bodies.length !== 1 ||
    sourceChildren(bodies[0]!, "DocRoot").length !== 1 ||
    base.signatureStatus !== "absent" ||
    base.versions.length ||
    base.versionIssue ||
    (base.documentType !== undefined && base.documentType !== "OFD")
  ) {
    throw new Error("整件签署仅支持未签名、无版本历史的普通单文档 OFD。");
  }
  if (!base.documents.has(document) || !readSourcePermissions(base, document).signature) {
    throw new Error("找不到指定文档或文档权限不允许签署。");
  }
  const pages = base.pages.filter(page => page.documentPath === document && page.id === pageRef);
  const page = pages[0];
  const size = page && readSourcePageArea(base, page.path)?.physicalBox;
  if (!page || pages.length !== 1 || !size || size.x !== 0 || size.y !== 0) {
    throw new Error("无法确定签署页或页面原点。");
  }
  const box = parseSourceBoundary(boundary);
  if (
    clip !== undefined ||
    box.x < 0 ||
    box.y < 0 ||
    box.width <= 0 ||
    box.height <= 0 ||
    box.x + box.width > size.width + 1e-6 ||
    box.y + box.height > size.height + 1e-6
  ) {
    throw new Error("整件签署需要页面内未裁切的完整章位。");
  }
  return Object.freeze({
    bytes: new Uint8Array(base.original),
    stamp: Object.freeze({ document, pageRef, boundary }),
    pageNumber: base.pages.indexOf(page) + 1,
    pageSize: Object.freeze({ ...size }),
    boundary: box,
    ...(request.signal ? { signal: request.signal } : {})
  });
}

/**
 * Resolves a placement for offline inspection using the same checks as submission.
 * The page number is a physical ordinal. An OFD page ID need not equal its ordinal.
 * @param bytes - Complete unsigned package.
 * @param pageNumber - One-based page number.
 * @param boundary - OFD rectangle in millimetres, measured from the upper left.
 * @returns Isolated request and page geometry. Submission rechecks the actual bytes.
 */
export function prepareOFDDocumentSeal(
  bytes: Uint8Array,
  pageNumber: number,
  boundary: string
): OFDDocumentSealUpload {
  const base = readSourceBase(bytes, readSourceArchive(bytes, {}));
  const page = base.pages[pageNumber - 1];
  if (!Number.isSafeInteger(pageNumber) || !page) {
    throw new Error("签署页码超出范围。");
  }
  return upload(base, { bytes, stamp: { document: page.documentPath, pageRef: page.id, boundary } });
}

/**
 * Requests one seal from a service that returns an entire package. The service
 * never receives the baseline used to validate its reply.
 * @param request - Unsigned OFD and approved stamp.
 * @param options - Independently selected signer and service.
 * @returns Signed bytes only after integrity, identity and placement checks.
 */
export async function requestOFDDocumentSeal(
  request: OFDDocumentSealRequest,
  options: OFDDocumentSealOptions
): Promise<OFDDocumentSealResult> {
  const { signal } = request;
  const { algorithm, checkCertificate, expectedSealId } = options;
  signal?.throwIfAborted();
  if (expectedSealId !== undefined && !expectedSealId.trim()) {
    throw new Error("请指定有效的电子印章标识。");
  }
  const certificate = new Uint8Array(options.certificate);
  const key = readCertificate(certificate).publicKey;
  if (
    !algorithm ||
    (algorithm === oids.sm2WithSm3 &&
      key.parameters !== oids.sm2Curve &&
      key.algorithm !== oids.sm2Curve)
  ) {
    throw new Error("预期签署人证书与签名算法不匹配。");
  }
  const original = new Uint8Array(request.bytes);
  const base = readSourceBase(original, readSourceArchive(original, {}));
  const input = upload(base, request);
  const received = await options.sign(input);
  signal?.throwIfAborted();
  const result = await acceptDocumentSeal(base, input, new Uint8Array(received), {
    certificate,
    algorithm,
    checkCertificate,
    ...(expectedSealId !== undefined ? { expectedSealId } : {})
  });
  signal?.throwIfAborted();
  return result;
}
