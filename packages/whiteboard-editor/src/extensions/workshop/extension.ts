import { workspaceService } from "../../plugin";
import { workshop } from "./panel";

export const Workshop = workspaceService("workshop", { open: workshop });
