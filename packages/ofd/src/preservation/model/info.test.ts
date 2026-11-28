import { expect, it } from "vitest";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";

it("reads the declared producer of each document without rewriting it", async () => {
  const document = OFDDocument.create({ metadata: { title: "x", creator: "QuirekitOFD" } });
  document.addPage({ width: 210, height: 297 });
  const bytes = await document.save(), source = openOFDSource(bytes), path = source.pages[0]!.documentPath;
  expect(source.creator(path)).toBe("QuirekitOFD");
  expect(source.save()).toEqual(bytes);
  const plain = OFDDocument.create();
  plain.addPage({ width: 210, height: 297 });
  const other = openOFDSource(await plain.save());
  expect(other.creator(other.pages[0]!.documentPath)).not.toBe("QuirekitOFD");
});
