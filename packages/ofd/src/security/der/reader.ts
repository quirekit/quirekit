import type { DerNode } from "./types";

/** Error raised for DER that does not match the expected signature structure. */
export class DerError extends Error {
  /**
   * @param message - Chinese explanation shown in verification reports.
   */
  constructor(message: string) {
    super(message);
    this.name = "DerError";
  }
}

const textDecoder = new TextDecoder();

/** Bounded DER reader for signature values and certificates; it never interprets indefinite lengths. */
export class DerReader {
  /** Complete owned input. */
  readonly bytes: Uint8Array;
  #count = 0;

  /**
   * @param bytes - Complete DER input, at most 32 MiB.
   */
  constructor(bytes: Uint8Array) {
    if (!bytes.length || bytes.length > 32 * 1024 * 1024) {
      throw new DerError("签名数据为空或超过大小上限。");
    }
    this.bytes = bytes;
  }

  /**
   * Reads the value starting at an offset.
   * @param offset - Tag offset.
   * @param limit - End of the containing value.
   * @returns Checked node.
   */
  node(offset = 0, limit = this.bytes.length): DerNode {
    if (++this.#count > 200_000 || offset + 2 > limit) {
      throw new DerError("签名数据结构不完整。");
    }

    const start = offset;
    const tag = this.bytes[offset++]!;

    if ((tag & 31) === 31) {
      throw new DerError("签名数据使用了不支持的多字节标签。");
    }

    const head = this.bytes[offset++]!;
    let length = head;

    if (head >= 128) {
      const count = head & 127;
      if (!count || count > 4 || offset + count > limit) {
        throw new DerError("签名数据的长度编码无效。");
      }

      length = 0;

      for (let index = 0; index < count; index++) {
        length = length * 256 + this.bytes[offset++]!;
      }
    }
    if (length > limit - offset) {
      throw new DerError("签名数据字段超出边界。");
    }
    return { tag, start, contentStart: offset, end: offset + length };
  }

  /**
   * @returns The single top-level value, rejecting trailing bytes.
   */
  root(): DerNode {
    const root = this.node();
    if (root.end !== this.bytes.length) {
      throw new DerError("签名数据存在未解释的尾部字节。");
    }
    return root;
  }

  /**
   * @param node - Constructed value.
   * @param tag - Expected tag, when checked.
   * @returns Immediate children.
   */
  children(node: DerNode | undefined, tag?: number): DerNode[] {
    if (!node || !(node.tag & 32) || (tag !== undefined && node.tag !== tag)) {
      throw new DerError("签名数据缺少预期的结构。");
    }

    const children: DerNode[] = [];

    for (let offset = node.contentStart; offset < node.end; ) {
      const child = this.node(offset, node.end);
      children.push(child);
      offset = child.end;
    }
    return children;
  }

  /**
   * @param node - Value.
   * @param tag - Required tag.
   * @returns The same node.
   */
  expect(node: DerNode | undefined, tag: number): DerNode {
    if (node?.tag !== tag) {
      throw new DerError("签名数据字段类型不符。");
    }
    return node;
  }

  /**
   * @param node - Any value.
   * @returns Content bytes without the header.
   */
  content(node: DerNode): Uint8Array {
    return this.bytes.subarray(node.contentStart, node.end);
  }

  /**
   * @param node - Any value.
   * @returns Complete encoding, including tag and length.
   */
  encoded(node: DerNode): Uint8Array {
    return this.bytes.subarray(node.start, node.end);
  }

  /**
   * @param node - INTEGER.
   * @returns Unsigned big integer value.
   */
  integer(node: DerNode | undefined): bigint {
    const content = this.content(this.expect(node, 2));
    if (!content.length || content[0]! >= 128) {
      throw new DerError("签名数据中的整数无效。");
    }
    return content.reduce((value, byte) => value * 256n + BigInt(byte), 0n);
  }

  /**
   * @param node - OBJECT IDENTIFIER.
   * @returns Dotted decimal form.
   */
  oid(node: DerNode | undefined): string {
    const content = this.content(this.expect(node, 6));
    if (!content.length || content.at(-1)! >= 128) {
      throw new DerError("签名数据中的算法标识无效。");
    }

    const parts: number[] = [];
    let value = 0;

    for (const byte of content) {
      value = value * 128 + (byte & 127);
      if (value > Number.MAX_SAFE_INTEGER / 128) {
        throw new DerError("签名数据中的算法标识过长。");
      }
      if (byte < 128) {
        parts.push(value);
        value = 0;
      }
    }

    const first = parts.shift()!;
    return [
      Math.min(2, Math.floor(first / 40)),
      first - Math.min(2, Math.floor(first / 40)) * 40,
      ...parts
    ].join(".");
  }

  /**
   * @param node - BIT STRING with whole bytes.
   * @returns Payload bytes.
   */
  bits(node: DerNode | undefined): Uint8Array {
    const content = this.content(this.expect(node, 3));
    if (!content.length || content[0] !== 0) {
      throw new DerError("签名数据中的位串不是整字节。");
    }
    return content.subarray(1);
  }

  /**
   * @param node - OCTET STRING.
   * @returns Payload bytes.
   */
  octets(node: DerNode | undefined): Uint8Array {
    return this.content(this.expect(node, 4));
  }

  /**
   * @param node - Character or time string.
   * @returns Decoded text.
   */
  text(node: DerNode | undefined): string {
    if (!node) {
      throw new DerError("签名数据缺少文字字段。");
    }

    const content = this.content(node);

    if (node.tag === 30) {
      let text = "";
      for (let index = 0; index + 1 < content.length; index += 2) {
        text += String.fromCharCode(content[index]! * 256 + content[index + 1]!);
      }
      return text;
    }
    if (![12, 19, 20, 22, 23, 24, 26].includes(node.tag)) {
      throw new DerError("签名数据中的文字字段类型不受支持。");
    }
    return node.tag === 20 ? String.fromCharCode(...content) : textDecoder.decode(content);
  }
}
