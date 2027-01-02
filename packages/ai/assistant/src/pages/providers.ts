import type { QuireAiModelPort } from "@quirekit/ai-runtime";
import { generateQuireAiDiagram } from "@quirekit/ai-runtime/diagram";
import { generateQuireAiPageOutline } from "@quirekit/ai-runtime/outline";
import { proofreadQuireAiPages, quireAiPageEditingInstructions, readQuireAiPages, translateQuireAiPages } from "@quirekit/ai-runtime/reading";
import { createQuireAiPiResponder } from "../responder/pi";
import { createQuireAiHistory } from "../stores/conversations/history";
import { createQuireAiModelSelectionStore } from "../stores/model-selection";
import type { QuireAiPageProviderHost, QuireAiPageProviders } from "./types";

/**
 * Connects an application's models to the AI actions of the PDF editor: the assistant, proofreading, translation,
 * the outline and diagrams. Every action follows the model chosen in the assistant.
 * @param host - Application-owned model access.
 * @returns Callbacks to pass to `PdfEditor` as properties of the same names.
 */
export function createQuireAiPageProviders(host: QuireAiPageProviderHost): QuireAiPageProviders {
  const selection = host.storage && createQuireAiModelSelectionStore(host.storage);

  /** @param effort - Shorter thinking for page batches. @returns The model chosen in the panel, or the default one. */
  async function port(effort?: "minimal"): Promise<QuireAiModelPort> {
    const models = await host.connection();
    if (!models.resolveModelPort) {
      host.configure?.();
      throw new Error(host.locale?.() === "en" ? "No model is connected. Connect one in the model settings." : "尚未连接模型，请在模型设置中连接。");
    }
    const id = await selection?.loadSelectedModelId();
    const chosen = [models.primaryModel, ...models.availableModels ?? []].find(model => model.id === id) ?? models.primaryModel;
    return models.resolveModelPort(chosen.id, effort);
  }

  return {
    async connectReading(signal, reconnect, documentKey) {
      signal.throwIfAborted();
      const history = createQuireAiHistory(documentKey);
      // A refresh retires the old connection after its replacement has already subscribed, so each needs its own entry.
      const notify = () => reconnect();
      host.mounted?.add(notify);
      signal.addEventListener("abort", () => host.mounted?.delete(notify), { once: true });
      const models = await host.connection();
      signal.throwIfAborted();
      const { resolveAgentRuntime, resolveModelPort } = models;
      return {
        ...history?.workspace,
        primaryModel: models.primaryModel, providerStatus: models.providerStatus,
        ...(models.availableModels && { availableModels: models.availableModels }),
        ...(selection && { modelSelectionStore: selection }),
        ...(host.configure && { providerSettings: { open: host.configure } }),
        ...(resolveAgentRuntime && {
          /** @returns An agent restricted to the commands captured for this revision. */
          createEditor: () => createQuireAiPiResponder(resolveAgentRuntime,
            { systemPrompt: quireAiPageEditingInstructions, maxModelTurns: 8, ...(history && { sessions: history.sessions }) })
        }),
        ...(resolveModelPort && {
          read: (source, selected) => readQuireAiPages({ ...source, model: resolveModelPort(selected.id, "minimal") })
        })
      };
    },
    proofread: async source => proofreadQuireAiPages({ ...source, model: await port("minimal") }),
    translate: async source => translateQuireAiPages({ ...source, model: await port("minimal") }),
    generateOutline: async source => generateQuireAiPageOutline({ ...source, model: await port() }),
    generateDiagram: async source => generateQuireAiDiagram({ ...source, model: await port() })
  };
}
