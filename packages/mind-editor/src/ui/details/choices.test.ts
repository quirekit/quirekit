import { expect, it } from "vitest";
import { mindEditorTranslator } from "../../locale/resolve";
import { formatMindProperties, parseMindProperties } from "../files/properties";
import { mindTopicKinds, mindTopicKindChoice, mindTopicLabels, mindTopicReferences, mindTopicImageSizes, mindTopicImageSize } from "./choices";

it("preserves preexisting topic kinds in a restricted host, without admitting other values", () => {
  const choices = mindTopicKinds([],"legacy",[{value:"task",label:"Task"},{value:"invalid!"}],mindEditorTranslator("en"));
  expect(choices.map(item => item.value)).toEqual(["task","legacy"]);
  expect(mindTopicKindChoice(" LEGACY ",choices,false)).toEqual({kind:"legacy",error:null});
  expect(mindTopicKindChoice("idea",choices,false).error).toBe("kindNotOffered");
  expect(mindTopicKindChoice("a b",choices).error).toBe("kindInvalid");
  expect(mindTopicKindChoice(undefined,choices,false)).toEqual({kind:"",error:null});
});

it("keeps missing references visible and deduplicates offered labels", () => {
  const references = mindTopicReferences([],"a","removed",mindEditorTranslator("en"));
  expect(references.map(item => item.value)).toEqual(["none","removed"]);
  expect(mindTopicLabels(["blue","blue","", "green"],["green"])).toEqual(["blue"]);
  expect(parseMindProperties(formatMindProperties({url:"x=1",note:""}))).toEqual({url:"x=1",note:""});
});

it("preserves a portrait image's source and offers only widths with bounded height", () => {
  const image = {dataUrl:"image",height:320,width:160,alt:"topic"};
  expect(mindTopicImageSizes(image).map(item => item.value)).toEqual(["128","160","192","256"]);
  expect(mindTopicImageSize(image,"192")).toEqual({image:{...image,width:192,height:384}});
  expect(mindTopicImageSize(image,undefined)).toBeUndefined();
});
