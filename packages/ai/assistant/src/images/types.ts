/** A picture to generate. */
export interface QuireAiImageRequest {
  /** What the picture shows, with its style and what it must leave out. */
  readonly prompt: string;
  /** Width in pixels. */
  readonly width: number;
  /** Height in pixels. */
  readonly height: number;
  /** Stops the request, such as when the editor closes. */
  readonly signal?: AbortSignal | undefined;
}

/** Generates pictures from descriptions through a model provider the page is connected to. */
export interface QuireAiImageGenerator {
  /** Provider and model, for the user. */
  readonly label: string;
  /**
   * @param request - What to draw and its size.
   * @returns PNG or JPEG bytes.
   */
  generate(request: QuireAiImageRequest): Promise<Uint8Array>;
}

/** How to reach Alibaba Cloud Model Studio's picture models. */
export interface QuireAiDashScopeImageOptions {
  /** Model Studio API key. */
  readonly apiKey: string;
  /** Origin of the Model Studio or Qwen API, such as `https://dashscope.aliyuncs.com` or `https://maas.qianwenaiapi.com`. */
  readonly origin?: string | undefined;
  /** Picture model; a fast Qwen-Image model when left out. */
  readonly model?: string | undefined;
  /** Fetch implementation for tests or an application gateway. */
  readonly fetch?: typeof globalThis.fetch | undefined;
}
