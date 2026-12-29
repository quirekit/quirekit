import type { WhiteboardDocument } from "@quirekit/whiteboard";
import type { WhiteboardTransport } from "../../../src/board/collaboration/types";

/** Connected invitation. Only its creator can issue links or revoke both capabilities. */
export type Session = {
  document: WhiteboardDocument;
  transport: WhiteboardTransport;
  readOnly: boolean;
  links?: { view: string; edit: string };
  close: (revoke?: boolean) => void;
};
