import { NodeSelection } from "@quirekit/pm";
import { handleQuireControllerPaste } from "../../../events/clipboard";
import { createQuireSelectionCommandHandledResult } from "../result";
import type {
  QuireSelectionCommandDispatchResult,
  QuireSelectionDomainCommandConsumer,
  QuireSelectionDomainCommandDispatchOptions
} from "../types";
import { dispatchQuireSourceRangeSelectionCommand } from "./source-range";
import { readQuireSourceRangeCommandGuard } from "./source-range/guard";

/** Selection-domain consumer for object-like routes. */
export const objectSelectionCommandConsumer: QuireSelectionDomainCommandConsumer = {
  name: "object-domain",
  intents: ["copy", "cut", "delete", "paste", "text-mutation"],
  routeKinds: ["object"],
  handle: dispatchQuireObjectSelectionCommand
};

/**
 * Handles object-like commands through canonical source and capability facts.
 *
 * @param options - Routed selection command context.
 * @returns Selection-domain dispatch result for object-domain command ownership.
 */
function dispatchQuireObjectSelectionCommand(
  options: QuireSelectionDomainCommandDispatchOptions
): QuireSelectionCommandDispatchResult {
  const { commandRoute: route, clipboardEvent: event, runtime } = options;
  if (route.intent === "paste" && event?.clipboardData && route.selection instanceof NodeSelection) {
    const { range } = readQuireSourceRangeCommandGuard(route, "commandable");
    if (range?.from === route.selection.from && range.to === route.selection.to) {
      const result = handleQuireControllerPaste(runtime, event, true);
      if (result.handled) return createQuireSelectionCommandHandledResult(route, {
        consumer: "object-domain", effect: result.docChanged ? "document-change" : "unsupported-action", docChanged: result.docChanged
      });
    }
  }
  return dispatchQuireSourceRangeSelectionCommand(options, "object-domain");
}
