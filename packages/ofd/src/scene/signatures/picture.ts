import { OFDSourceError } from "../../preservation/error";
import { SealFields } from "./der";
import type { SealPicture } from "./types";

/**
 * Reads only the explicit seal picture, without interpreting certificates or validating signatures.
 * @param bytes - Complete signed-value or standalone seal bytes.
 * @param standalone - Whether SignedInfo/Seal directly names a seal.
 * @returns Checked appearance payload from SES 1, 4 or 5.
 */
export function readSealPicture(bytes: Uint8Array, standalone = false): SealPicture {
  const reader = new SealFields(bytes);
  const root = reader.field();

  if (root.end !== bytes.length) {
    throw new OFDSourceError("签章外观数据存在未解释的尾部。");
  }

  const outer = reader.sequence(root);
  let seal = outer;
  let version: number | undefined;

  if (!standalone) {
    const tbs = reader.sequence(outer[0]);
    version = reader.integer(tbs[0]);

    if (
      version === 1
        ? outer.length !== 2 || outer[1]?.tag !== 3
        : ![4, 5].includes(version) ||
          outer.length < 4 ||
          outer.length > 5 ||
          outer[1]?.tag !== 4 ||
          outer[2]?.tag !== 6 ||
          outer[3]?.tag !== 3
    ) {
      throw new OFDSourceError("暂不支持此签章外观结构或版本。");
    }

    seal = reader.sequence(tbs[1]);
  }
  // Follow the seal-info contract explicitly; unrelated OCTET STRINGs may contain certificates or arbitrary bytes.
  const info = reader.sequence(seal[0]);
  const header = reader.sequence(info[0]);
  const sealVersion = reader.integer(header[1]);

  if (
    reader.text(header[0]) !== "ES" ||
    ![1, 4, 5].includes(sealVersion) ||
    (version !== undefined && version !== sealVersion)
  ) {
    throw new OFDSourceError("签章头标识或版本不受支持。");
  }

  const picture = reader.sequence(info[3]);
  const type = reader.text(picture[0]).toLowerCase();
  const width = reader.integer(picture[2]);
  const height = reader.integer(picture[3]);
  const payload = picture[1];

  if (
    picture.length !== 4 ||
    payload?.tag !== 4 ||
    payload.start === payload.end ||
    width > 10_000 ||
    height > 10_000
  ) {
    throw new OFDSourceError("签章图片结构或物理尺寸无效。");
  }

  const data = bytes.slice(payload.start, payload.end);

  if (
    type === "png" &&
    [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => data[index] === value)
  ) {
    return Object.freeze({ format: "png", data, width, height });
  }
  if (["jpg", "jpeg"].includes(type) && data[0] === 255 && data[1] === 216 && data[2] === 255) {
    return Object.freeze({ format: "jpg", data, width, height });
  }
  if (type === "ofd" && data[0] === 80 && data[1] === 75 && data[2] === 3 && data[3] === 4) {
    return Object.freeze({ format: "ofd", data, width, height });
  }

  throw new OFDSourceError(`签章图片类型 ${type || "未知"} 尚不支持，或数据与声明不一致。`);
}
