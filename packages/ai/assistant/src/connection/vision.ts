import type { QuireAiBrowserModelConfig } from "../provider-settings/types";

// Model families known to read images. A name outside them is treated as text-only until its settings say otherwise.
const visionModels = /(?:^|[-_/.])(?:vl|vision|omni|qvq)(?:$|[-_/.\d])|gpt-4o|gpt-4\.1|gpt-5|(?:^|[-_/])o[34](?:$|-)|claude|gemini|glm-[\d.]+v|pixtral|llava|kimi-k2\.5|kimi-latest|qwen3\.7-plus|deepseek-flash/iu;

/**
 * @param config - Browser-direct model profile.
 * @returns Whether the model reads images: as its settings state, otherwise by its model name.
 */
export function quireAiModelVision(config: Pick<QuireAiBrowserModelConfig, "model" | "vision">): boolean {
  return config.vision ?? visionModels.test(config.model);
}
