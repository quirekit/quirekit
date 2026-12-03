import { describe, expect, it } from "vitest";
import { strToU8 } from "fflate";
import { children, parsePart } from "../opc/xml";
import { readChartSources } from "./sources";

describe("Native chart source references", () => {
  it("resolves quoted local worksheet names, deduplicates references and excludes external or dynamic sources", () => {
    const chart = parsePart(strToU8(`<plot>
      <ser>
        <cat><strRef><f>'Q1! O''Brien'!$B$3:$B$6</f></strRef></cat>
        <val><numRef><f>$G$3:$G$6</f></numRef></val>
      </ser>
      <ser>
        <cat><strRef><f>'q1! o''brien'!B3:B6</f></strRef></cat>
        <val><numRef><f>'[external.xlsx]Q1'!$D$3:$D$6</f></numRef></val>
      </ser>
      <ser>
        <val><numRef><f>DemandRange</f></numRef></val>
      </ser>
    </plot>`), "chart.xml").documentElement!;
    const sources = readChartSources(children(chart, "ser"), "current", new Map([["q1! o'brien", "quarter"]]));
    expect(sources).toEqual([
      { role: "categories", range: { sheetId: "quarter", startRow: 2, endRow: 5, startColumn: 1, endColumn: 1 } },
      { role: "values", range: { sheetId: "current", startRow: 2, endRow: 5, startColumn: 6, endColumn: 6 } }
    ]);
  });
});
