import assert from "node:assert/strict";
import test from "node:test";
import { lineDate, nextLineRecord, releaseLine } from "./line.mjs";

test("reads the major.minor line", () => {
  assert.equal(releaseLine("0.3.3"), "0.3");
  assert.equal(releaseLine("1.2.0-beta.1"), "1.2");
  assert.throws(() => releaseLine("next"));
});

test("dates a patch by the first release of its line", () => {
  const record = { line: "0.3", since: "2026-12-03" };
  assert.equal(lineDate("0.3.7", record, "2027-05-01"), "2026-12-03");
  assert.equal(lineDate("0.4.0", record, "2027-05-01"), "2027-05-01");
  assert.equal(lineDate("0.3.0", undefined, "2027-05-01"), "2027-05-01");
});

test("starts a new record only when the line changes", () => {
  const record = { line: "0.3", since: "2026-12-03" };
  assert.equal(nextLineRecord(record, "0.3.4", "2027-01-10"), record);
  assert.deepEqual(nextLineRecord(record, "0.4.0", "2027-01-10"), { line: "0.4", since: "2027-01-10" });
});
