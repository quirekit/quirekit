import { parseIndex } from "../../opc/xml";
import { builtinNumberFormats } from "../../styles/numbers";
import { localStyleIndex } from "../../styles/reference";
import { checkMetadataSize } from "../archive/part";
import type { Member } from "../archive/types";
import { scanXml } from "./xml";

const invalid = "XLSX 单元格样式索引无效。";

/** @param file - Original package. @param part - Native style sheet. @param signal - Task lifetime.
 * @returns Number formats in native cell style order without constructing the editable appearance tree. */
export async function readNumberFormats(file: Blob, part: Member, signal?: AbortSignal): Promise<(string | undefined)[]> {
  checkMetadataSize(part);
  const custom = new Map<number, string>();
  const named: (number | undefined)[] = [], local: (number | undefined)[] = [], parents: number[] = [];
  // Only direct children participate. A number format in a differential style must never replace a global code.
  await scanXml(file, part, "styleSheet", signal, () => {}, (tag, stack) => {
    if (stack.length !== 3) return;
    const group = stack[1], name = stack[2], attrs = tag.attributes;
    if (group === "numFmts" && name === "numFmt") {
      const id = parseIndex(attrs.numFmtId?.value);
      if (id !== undefined && attrs.formatCode) custom.set(id, attrs.formatCode.value);
    } else if (group === "cellStyleXfs" || group === "cellXfs") {
      if (name !== "xf") throw new Error(invalid);
      const id = parseIndex(attrs.numFmtId?.value);
      if (group === "cellStyleXfs") named.push(id);
      else {
        local.push(localStyleIndex(attrs.applyNumberFormat?.value, id));
        parents.push(parseIndex(attrs.xfId?.value) ?? 0);
      }
      if (local.length > 65535 || named.length > 65535) throw new Error("工作簿样式过多，无法在本地查看。");
    }
  }, () => {}, () => {});
  if (!local.length) return [undefined];
  return local.map((id, index) => {
    const effective = id ?? named[parents[index]!] ?? 0;
    return custom.get(effective) || builtinNumberFormats.get(effective);
  });
}

/** @param source - Native formats. @param used - Format codes retained by the selected sheet.
 * @param reserve - Charges temporary lookup space and retained codes to the same worksheet budget.
 * @returns Stable per-sheet format references and a way to discard the source mapping. */
export function sheetFormats(source: readonly (string | undefined)[], used: (string | undefined)[], reserve: (cost: number) => void) {
  const ids = new Map<string | undefined, number>();
  const bytes = (source.length + 1) * Uint32Array.BYTES_PER_ELEMENT;
  reserve(bytes);
  const slots = new Uint32Array(source.length + 1);
  return {
    /** @param index - Native style. @param date - ISO date without an explicit format.
     * @returns A local slot. The extra source position is reserved for the synthetic ISO date format. */
    slot(index: number, date: boolean): number {
      if (!Number.isInteger(index) || index < 0 || index >= source.length) throw new Error(invalid);
      if (date && !source[index]) index = source.length;
      if (slots[index]) return slots[index]! - 1;
      const code = index === source.length ? "yyyy-mm-dd hh:mm:ss" : source[index];
      let id = ids.get(code);
      if (id === undefined) {
        reserve(64 + (code === undefined ? 0 : 64 + 2 * code.length));
        id = used.push(code) - 1;
        ids.set(code, id);
      }
      slots[index] = id + 1;
      return id;
    },
    /** Release the lookup charge once no more cells can be appended. */
    finish(): void {
      reserve(-bytes - ids.size * 64);
      ids.clear();
    }
  };
}
