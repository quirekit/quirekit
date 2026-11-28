import { OFDSourceError } from "../../preservation/error";
import type { SealField } from "./types";

/** Bounded, nonrecursive field access for seal appearance extraction, not a signature validator. */
export class SealFields {
  readonly bytes: Uint8Array;
  #count = 0;

  /**
   * @param bytes - Complete definite-length signed value or seal.
   */
  constructor(bytes: Uint8Array) {
    if (!bytes.length || bytes.length > 16 * 1024 * 1024) {
      throw new OFDSourceError("签章数据超过外观读取大小上限。");
    }
    this.bytes = bytes;
  }

  /**
   * @param offset - Tag offset.
   * @param limit - Containing value end.
   * @returns Checked payload range.
   */
  field(offset = 0, limit = this.bytes.length): SealField {
    if (++this.#count > 4096 || offset + 2 > limit) {
      throw new OFDSourceError("签章字段数量或长度无效。");
    }

    const tag = this.bytes[offset++]!;
    const head = this.bytes[offset++]!;

    if ((tag & 31) === 31) {
      throw new OFDSourceError("签章外观不支持此标签编码。");
    }

    let length = head;

    if (head >= 128) {
      const count = head & 127;
      if (!count || count > 4 || offset + count > limit || this.bytes[offset] === 0) {
        throw new OFDSourceError("签章外观不支持此长度编码。");
      }

      length = 0;

      for (let index = 0; index < count; index++) {
        length = length * 256 + this.bytes[offset++]!;
      }
      if (length < 128) {
        throw new OFDSourceError("签章字段长度编码无效。");
      }
    }
    if (length > limit - offset) {
      throw new OFDSourceError("签章字段超出数据边界。");
    }
    return { tag, start: offset, end: offset + length };
  }

  /**
   * @param field - Expected sequence.
   * @returns Immediate fields only; nested certificates stay opaque.
   */
  sequence(field: SealField | undefined): readonly SealField[] {
    if (field?.tag !== 48) {
      throw new OFDSourceError("签章外观结构缺少序列。");
    }

    const fields: SealField[] = [];

    for (let offset = field.start; offset < field.end; ) {
      const child = this.field(offset, field.end);
      fields.push(child);
      offset = child.end;
    }
    return fields;
  }

  /**
   * @param field - Expected integer.
   * @returns Positive bounded integer.
   */
  integer(field: SealField | undefined): number {
    if (
      field?.tag !== 2 ||
      field.end <= field.start ||
      field.end - field.start > 4 ||
      this.bytes[field.start]! >= 128
    ) {
      throw new OFDSourceError("签章版本或尺寸无效。");
    }

    let value = 0;

    for (let offset = field.start; offset < field.end; offset++) {
      value = value * 256 + this.bytes[offset]!;
    }
    if (!value) {
      throw new OFDSourceError("签章版本或尺寸必须大于零。");
    }
    return value;
  }

  /**
   * @param field - Expected IA5 string.
   * @returns ASCII field without normalization.
   */
  text(field: SealField | undefined): string {
    if (field?.tag !== 22 || field.end - field.start > 256) {
      throw new OFDSourceError("签章文字字段无效。");
    }

    const bytes = this.bytes.subarray(field.start, field.end);

    if (bytes.some(value => value > 127)) {
      throw new OFDSourceError("签章文字编码无效。");
    }
    return new TextDecoder().decode(bytes);
  }
}
