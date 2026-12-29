import { workspaceService } from "../../plugin";
import { join, toggleSharing } from "./room";

export { createWhiteboardSocketTransport } from "./socket";
export type { WhiteboardSocketOptions } from "./types";
export const Collaboration = workspaceService("collaboration", { join, toggle: toggleSharing });
