import {
  derBits,
  derGeneralizedTime,
  derIa5,
  derInteger,
  derOctets,
  derOid,
  derSequence,
  derUtf8,
  derValue,
  generalizedTime
} from "../der/writer";
import type { OFDTestSigner } from "./signer";

/** Options for a test electronic seal. */
export interface OFDTestSealOptions {
  /** Seal name; “（测试）” is appended. */
  readonly name: string;
  /** Signer that acts as the seal maker. */
  readonly maker: OFDTestSigner;
  /** Certificates of the users allowed to sign with the seal. */
  readonly users: readonly Uint8Array[];
  /** Appearance image: PNG, JPEG or a single-page OFD. */
  readonly picture: { readonly type: "png" | "jpg" | "ofd"; readonly data: Uint8Array };
  /** Physical size in millimetres. */
  readonly width: number;
  /** Physical size in millimetres. */
  readonly height: number;
  /** Seal identifier; defaults to a random one. */
  readonly id?: string;
  /** Creation time and start of validity; defaults to now. The seal stays valid for one year from it. */
  readonly validFrom?: Date;
  /** Structure version: 4 (GB/T 38540) or 5 (GM/T 0031-2025); defaults to 4. */
  readonly version?: 4 | 5;
  /** Timestamp service over the maker's signature value, carried as the version 5 `timeStamp [1]`. */
  readonly timestamp?: (signature: Uint8Array) => Promise<Uint8Array>;
}

/**
 * Creates an electronic seal (`SESeal`, GB/T 38540 version 4 or GM/T 0031-2025 version 5) signed by a test maker. It
 * verifies, but it is not issued by a seal authority and has no legal effect; its name says so.
 * @param options - Name, maker, users, appearance, size, version and optional timestamp.
 * @returns DER seal.
 */
export async function createOFDTestSeal(options: OFDTestSealOptions): Promise<Uint8Array> {
  const now = options.validFrom ?? new Date();
  const until = new Date(now);
  until.setUTCFullYear(until.getUTCFullYear() + 1);
  const id =
    options.id ??
    Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  const property = derSequence(
    derInteger(1),
    derUtf8(`${options.name}（测试）`),
    derInteger(1),
    derSequence(...options.users.map(derOctets)),
    derGeneralizedTime(generalizedTime(now)),
    derGeneralizedTime(generalizedTime(now)),
    derGeneralizedTime(generalizedTime(until))
  );
  // GB/T 38540 6.1.2.5 names image types in capitals (PNG, JPG); OFD appearances keep the lower-case name producers use.
  const picture = derSequence(
    derIa5(options.picture.type === "ofd" ? "ofd" : options.picture.type.toUpperCase()),
    derOctets(options.picture.data),
    derInteger(Math.max(1, Math.round(options.width))),
    derInteger(Math.max(1, Math.round(options.height)))
  );
  const info = derSequence(
    derSequence(derIa5("ES"), derInteger(options.version ?? 4), derIa5("QuireKit")),
    derIa5(id),
    property,
    picture
  );
  const signature = await options.maker.sign(info);
  const token = await options.timestamp?.(signature);
  return derSequence(
    info,
    derOctets(options.maker.certificate),
    derOid(options.maker.algorithm),
    derBits(signature),
    ...(token ? [derValue(161, derBits(token))] : [])
  );
}
