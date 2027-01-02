import { mindMapLabelColorNames, mindMapLabelColorPattern } from "../details/label-colors/read";
import { mindMapMarkerGroups } from "../details/markers";
const identity = { type: "string", minLength: 1, maxLength: 160 };

/** JSON Schema of an Agent mind map edit, shared by insertion and incremental update. */
export const mindMapDiagramSchema = Object.freeze({
  type: "object",
  properties: {
    title: { type: "string", maxLength: 200 },
    topics: { type: "array", maxItems: 400, items: { type: "object", additionalProperties: false, required: ["id"], properties: {
      id: identity, text: { type: "string", maxLength: 2000 }, parent: identity, index: { type: "integer", minimum: 0 },
      note: { anyOf: [{ type: "string", maxLength: 10000 }, { type: "null" }] },
      link: { anyOf: [{ type: "string", maxLength: 2000 }, { type: "null" }] },
      collapsed: { type: "boolean" },
      kind: { anyOf: [{ type: "string", pattern: "^[a-z][a-z0-9-]{0,31}$" }, { type: "null" }] },
      props: { type: "object", maxProperties: 50, additionalProperties: { anyOf: [{ type: "string", maxLength: 4000 }, { type: "null" }] } },
      ref: { anyOf: [identity, { type: "null" }] },
      ...Object.fromEntries(mindMapMarkerGroups.map(({ field, admitted }) => [field, { anyOf: [{ type: "string", enum: [...admitted] }, { type: "null" }] }])),
      labels: { anyOf: [{ type: "array", minItems: 1, maxItems: 20, uniqueItems: true, items: { type: "string", minLength: 1, maxLength: 64 } }, { type: "null" }] }
    } } },
    labelColors: { type: "object", maxProperties: 100, additionalProperties: { anyOf: [{ type: "string", enum: [...mindMapLabelColorNames] }, { type: "string", pattern: mindMapLabelColorPattern }, { type: "null" }] } },
    remove: { type: "array", maxItems: 400, items: identity },
    layout: { type: "string", enum: ["mind-map", "logical-right", "logical-left", "organization", "timeline"] }
  },
  additionalProperties: false
});
