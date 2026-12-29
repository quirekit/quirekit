import { whiteboardAssistantModule } from "../assistant/startup";
import { prepareWhiteboardAssistant } from "../assistant/task";

export const chatModule = whiteboardAssistantModule("conversation", () => import("./conversation"), import.meta.url);

/** Start module requests on intent without starting the model host. */
export function prepareAssistant(): void {
  prepareWhiteboardAssistant();
  chatModule.prepare();
}
