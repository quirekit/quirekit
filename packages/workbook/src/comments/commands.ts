import { Type } from "typebox";
import { defineWorkbookCommand } from "../commands/definition";
import { maximumWorkbookCommentLength } from "./model";

const text = Type.String({ minLength: 1, maxLength: maximumWorkbookCommentLength });
const threadId = Type.String({ format: "uuid", description: "The stable root ID from the cell discussion." });
const messageId = Type.String({ format: "uuid", description: "The root or reply ID in this discussion." });
const schema = { additionalProperties: false };

/** Described worksheet discussion commands. The workbook authority supplies the actor. */
export const workbookCommentCommands = {
  addCellComment: defineWorkbookCommand({
    target: "range", category: "Comments", risk: "policy",
    description: "Publish one plain-text discussion for the selected cell or rectangle. Reply to an existing discussion through replyToCellComment.",
    params: Type.Object({ text }, schema),
    run({ editComment }, { text }) { editComment({ kind: "add", text }); }
  }),
  replyToCellComment: defineWorkbookCommand({
    target: "range", category: "Comments", risk: "policy",
    description: "Reply to an open discussion using its current range and thread ID. An imported legacy note becomes a discussion.",
    params: Type.Object({ threadId, text }, schema),
    run({ editComment }, { threadId, text }) { editComment({ kind: "reply", threadId, text }); }
  }),
  editCellComment: defineWorkbookCommand({
    target: "range", category: "Comments", risk: "policy",
    description: "Replace the authenticated author's message using the current discussion range and message IDs.",
    params: Type.Object({ threadId, messageId, text }, schema),
    run({ editComment }, { threadId, messageId, text }) { editComment({ kind: "edit", threadId, messageId, text }); }
  }),
  removeCellComment: defineWorkbookCommand({
    target: "range", category: "Comments", risk: "policy",
    description: "Remove a message. Removing the root removes the entire discussion. Only the author or a document moderator can remove it.",
    params: Type.Object({ threadId, messageId }, schema),
    run({ editComment }, { threadId, messageId }) { editComment({ kind: "remove", threadId, messageId }); }
  }),
  setCellCommentResolved: defineWorkbookCommand({
    target: "range", category: "Comments", risk: "policy",
    description: "Resolve or reopen the discussion covering the current range. Resolved messages remain readable.",
    params: Type.Object({ threadId, resolved: Type.Boolean() }, schema),
    run({ editComment }, { threadId, resolved }) { editComment({ kind: "resolve", threadId, resolved }); }
  })
};
