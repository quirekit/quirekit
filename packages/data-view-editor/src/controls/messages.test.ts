import { expect, it } from "vitest";
import { dataViewDisplayValue, dataViewMessages, dataViewOptionColors, filterDescription } from "./index";

it.each([[true,"Yes","Green"],[false,"是","绿色"]] as const)("keeps authored names and values while localizing the interface (%s)", (en,yes,green) => {
  const valid = {id:"flag", name:"有效", type:"boolean"} as const;
  const labels = {id:"label", name:"状态", type:"singleSelect", options:[{id:"a",label:"待办"}]} as const;
  expect(dataViewDisplayValue(valid,true,en)).toEqual(yes);
  expect(dataViewDisplayValue(labels,"a",en)).toEqual("待办");
  expect(filterDescription({fieldId:valid.id,op:"eq",value:true},[valid],en)).toContain(yes);
  expect(dataViewOptionColors(en).find(option => option.value==="success")?.label).toEqual(green);
  expect(dataViewMessages(en).resize(valid.name)).toContain("有效");
});
