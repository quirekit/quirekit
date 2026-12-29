import { expect, it, vi } from "vitest";
import { createWhiteboardDocument, type WhiteboardEditRequest } from "@quirekit/whiteboard";
import { renameWhiteboard } from "./rename";

it("renames one revision without replacing the scene, preview or caller-owned target", async () => {
  const document = createWhiteboardDocument("board","Original");
  const commit = vi.fn<WhiteboardEditRequest["commit"]>(() => "saved");
  const request = {document,commit,release:vi.fn()};
  await renameWhiteboard(request," Original ");
  expect(commit).not.toHaveBeenCalled();
  await renameWhiteboard(request," New title ");
  expect(commit).toHaveBeenCalledExactlyOnceWith({...document,title:"New title",revision:document.revision+1});
  expect(document.title).toBe("Original");
  expect(request.release).not.toHaveBeenCalled();
});

it("rejects empty, oversized, stale and read-only changes before a host can close the task", async () => {
  const commit = vi.fn<WhiteboardEditRequest["commit"]>(() => "readonly");
  const request = {document:createWhiteboardDocument("id"),commit,release:vi.fn()};
  for (const name of ["   ","A".repeat(201)]) await expect(renameWhiteboard(request,name)).rejects.toMatchObject({code:"nameInvalid"});
  expect(commit).not.toHaveBeenCalled();
  await expect(renameWhiteboard(request,"Board")).rejects.toMatchObject({code:"nameReadonly"});
  commit.mockReturnValue("missing");
  await expect(renameWhiteboard(request,"Board")).rejects.toMatchObject({code:"nameConflict"});
});
