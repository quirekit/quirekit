import type { QuireAiDashScopeImageOptions, QuireAiImageGenerator, QuireAiImageRequest } from "./types";

/** Picture model used when none is named: the fast Qwen-Image model. */
const defaultModel = "qwen-image-2.0";
/** Fewest and most pixels Qwen-Image accepts. */
const pixelRange = [512 * 512, 2048 * 2048] as const;
/** Most a side may exceed the other by. */
const widestRatio = 4;
/** Sides are kept to multiples of this. */
const grid = 16;
/** What no generated picture should show, besides what the prompt asks to leave out. */
const negativePrompt = "文字，水印，标志，二维码，模糊，畸形";

/**
 * @param request - Size asked for.
 * @returns The nearest size the model accepts, as `W*H`.
 */
export function dashScopeImageSize(request: Pick<QuireAiImageRequest, "width" | "height">): string {
  let width = Math.max(1, request.width), height = Math.max(1, request.height);
  // Shape first: a ribbon thinner than the model draws is widened to its limit.
  if (width / height > widestRatio) height = width / widestRatio;
  if (height / width > widestRatio) width = height / widestRatio;
  // Then area: scale both sides together into the accepted range.
  const area = width * height, scale = Math.sqrt(Math.min(pixelRange[1], Math.max(pixelRange[0], area)) / area);
  const side = (value: number) => Math.max(grid, Math.floor((value * scale) / grid) * grid);
  return `${side(width)}*${side(height)}`;
}

/**
 * Generates pictures with Qwen-Image on Alibaba Cloud Model Studio, calling its synchronous endpoint straight from the
 * page with the user's own key. Result links expire within a day, so each picture is downloaded at once.
 * @param options - Key, origin, model and fetch.
 * @returns The generator.
 */
export function createQuireAiDashScopeImages(options: QuireAiDashScopeImageOptions): QuireAiImageGenerator {
  const fetcher = options.fetch ?? globalThis.fetch.bind(globalThis);
  const origin = (options.origin ?? "https://dashscope.aliyuncs.com").replace(/\/+$/u, "");
  const model = options.model ?? defaultModel;
  return {
    label: `通义千问 · ${model}`,
    async generate(request) {
      const stop = request.signal ? { signal: request.signal } : {};
      const response = await fetcher(`${origin}/api/v1/services/aigc/multimodal-generation/generation`, {
        method: "POST", ...stop,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${options.apiKey}` },
        body: JSON.stringify({
          model,
          input: { messages: [{ role: "user", content: [{ text: request.prompt }] }] },
          // The prompt is already composed for the deck, so the service does not rewrite it.
          parameters: { size: dashScopeImageSize(request), n: 1, watermark: false, prompt_extend: false, negative_prompt: negativePrompt }
        })
      });
      const body = await response.json().catch(() => ({})) as {
        code?: string; message?: string; output?: { choices?: { message?: { content?: { image?: string }[] } }[] };
      };
      const url = body.output?.choices?.[0]?.message?.content?.find(part => part.image)?.image;
      if (!response.ok || !url) throw new Error(`Picture generation failed: ${body.code ?? response.status} ${body.message ?? ""}`.trim());
      const picture = await fetcher(url, stop);
      if (!picture.ok) throw new Error(`Picture download failed: ${picture.status}`);
      return new Uint8Array(await picture.arrayBuffer());
    }
  };
}
