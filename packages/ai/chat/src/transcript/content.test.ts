import { expect, it } from "vitest";
import { chatMarkdownStatus, chatSourceGroups } from "./content";
import type { ChatSourceLog } from "./types";

it("keeps a read's actual source and offers audited missing sections only after completion", () => {
  const log: ChatSourceLog = {messageId:"answer",evidence:[
    {fileId:"a", name:"Report", kind:"body", part:2, from:3},
    {fileId:"b", name:"Budget", kind:"range", part:1, range:"B5:B8"},
    {fileId:"a", name:"Report", kind:"coverage", part:1, total:3, complete:2, missing:[1]}
  ]};
  const {groups,open} = chatSourceGroups(log,"en");
  expect(open).toBe(true);
  expect(groups.map(group => group.name)).toEqual(["Report","Budget"]);
  expect(groups[0]?.links).toEqual([{row:log.evidence[0],label:"Text 2 L3"}]);
  expect(groups[1]?.links[0]?.label).toBe("Cells 1 B5:B8");
  expect(groups[0]?.resume).toContain("Report · 1");
  expect(chatSourceGroups({...log,pending:true},"zh-CN").groups[0]?.resume).toBe("");
  expect(chatSourceGroups(log,"zh-CN").groups[0]?.missing).toBe("尚未完整读取的部分 1");
});

it("never marks a stopped or failed response as complete", () => {
  expect(([undefined, "streaming", "complete", "stopped", "error"] as const).map(chatMarkdownStatus))
    .toEqual(["complete", "receiving", "complete", "stopped", "error"]);
});
