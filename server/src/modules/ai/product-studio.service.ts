import { env } from "@/config/env.config";
import { logger } from "@/config/logger";
import {
  productStudioInputSchema,
  productStudioOutputSchema,
  type ProductStudioInput,
  type ProductStudioOutput,
} from "@/modules/ai/ai.schema";
import { AppError } from "@/utils/app-error";

type ProductStudioContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface ProductStudioMessage {
  role: "system" | "user";
  content: string | ProductStudioContentPart[];
}

export interface AiConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  visionEnabled: boolean;
  timeoutMs: number;
}

interface GenerateProductStudioOptions {
  config?: AiConfig;
  fetchImpl?: typeof fetch;
}

export const getAiConfig = (): AiConfig => ({
  apiKey: env.AI_API_KEY,
  baseUrl: env.AI_BASE_URL,
  model: env.AI_MODEL,
  visionEnabled: env.AI_VISION_ENABLED,
  timeoutMs: env.AI_TIMEOUT_MS,
});

const SYSTEM_PROMPT = `You are an ecommerce copywriter for EZ Shop. Write accurate, specific product content from the supplied attributes and image.

Return a single JSON object with exactly these keys:
- name: product name, up to 120 characters
- description: 2-4 sentences, 20-1200 characters, no HTML
- tag: one of "Best Seller", "Trending", "Limited", "New", "Hot", "Sale"
- gender: one of "men", "women", "unisex"
- imageAlt: concise accessible image description, 5-160 characters. Omit this key when no image is supplied.
- seoTitle: search title, 10-70 characters
- seoDescription: meta description, 50-160 characters
- keywords: 3-10 short search phrases

Do not invent materials, discounts, certifications, visual details, or claims that are not supported by the input. Return JSON only, with no markdown or commentary.`;

const buildUserText = (input: ProductStudioInput) => {
  const tone = input.tone ?? "professional";

  return `Create product content in a ${tone} tone.

Product data:
${JSON.stringify(input, null, 2)}

Use the existing name when it is already clear. Preserve the product's meaning and only fill gaps that the data supports.`;
};

export const buildProductStudioMessages = (
  input: ProductStudioInput,
  includeImage: boolean,
): ProductStudioMessage[] => {
  const text = buildUserText(input);
  const image = input.image;

  const userContent: string | ProductStudioContentPart[] =
    includeImage && image
      ? [
          { type: "text", text },
          { type: "image_url", image_url: { url: image } },
        ]
      : text;

  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userContent },
  ];
};

export const parseProductStudioResult = (
  content: string,
): ProductStudioOutput => {
  const fenced = content.trim().match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : content.trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    throw new AppError("AI returned an invalid JSON response.", 502);
  }

  const result = productStudioOutputSchema.safeParse(parsed);
  if (!result.success) {
    throw new AppError(
      "AI returned product content in an invalid format.",
      502,
    );
  }

  return result.data;
};

interface CompletionRequest {
  input: ProductStudioInput;
  config: AiConfig;
  fetchImpl: typeof fetch;
  signal: AbortSignal;
  withJsonMode: boolean;
  includeImage: boolean;
}

const requestCompletion = ({
  input,
  config,
  fetchImpl,
  signal,
  withJsonMode,
  includeImage,
}: CompletionRequest) => {
  const body: Record<string, unknown> = {
    model: config.model,
    messages: buildProductStudioMessages(input, includeImage),
    temperature: 0.6,
    max_tokens: 1600,
  };

  if (withJsonMode) {
    body.response_format = { type: "json_object" };
  }

  return fetchImpl(`${config.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
    signal,
  });
};

const providerError = async (response: Response) => {
  const detail = await response.text().catch(() => "");

  logger.warn(
    { status: response.status, detail: detail.slice(0, 500) },
    "AI provider request failed",
  );

  return new AppError(
    `AI provider request failed (${response.status})`,
    response.status === 429 ? 503 : 502,
  );
};

interface FallbackRequest {
  input: ProductStudioInput;
  config: AiConfig;
  fetchImpl: typeof fetch;
  signal: AbortSignal;
  includeImage: boolean;
}

const sendWithFallback = async ({
  input,
  config,
  fetchImpl,
  signal,
  includeImage,
}: FallbackRequest) => {
  let response = await requestCompletion({
    input,
    config,
    fetchImpl,
    signal,
    withJsonMode: true,
    includeImage,
  });

  if (response.status !== 400) return response;

  response = await requestCompletion({
    input,
    config,
    fetchImpl,
    signal,
    withJsonMode: false,
    includeImage,
  });

  if (response.status === 400 && includeImage) {
    response = await requestCompletion({
      input,
      config,
      fetchImpl,
      signal,
      withJsonMode: false,
      includeImage: false,
    });
  }

  return response;
};

const readCompletionContent = (payload: unknown) => {
  const typed = payload as {
    choices?: Array<{ message?: { content?: unknown } }>;
  } | null;
  const content = typed?.choices?.[0]?.message?.content;

  if (typeof content !== "string" || !content.trim()) {
    throw new AppError("AI provider returned an empty response.", 502);
  }

  return content;
};

const toStudioError = (error: unknown) => {
  if (error instanceof AppError) return error;

  if (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  ) {
    return new AppError("AI request timed out. Please try again.", 504);
  }

  return new AppError("AI provider is unavailable. Please try again.", 502);
};

export const generateProductStudio = async (
  input: ProductStudioInput,
  options: GenerateProductStudioOptions = {},
): Promise<ProductStudioOutput> => {
  const config = options.config ?? getAiConfig();
  const fetchImpl = options.fetchImpl ?? fetch;

  if (!config.apiKey) {
    throw new AppError(
      "AI Product Studio is not configured. Add AI_API_KEY on the server.",
      503,
    );
  }

  const parsedInput = productStudioInputSchema.safeParse(input);
  if (!parsedInput.success) {
    throw new AppError("Invalid AI product studio input.", 400);
  }

  const includeImage = config.visionEnabled && Boolean(input.image);
  const signal = AbortSignal.timeout(config.timeoutMs);

  try {
    const response = await sendWithFallback({
      input,
      config,
      fetchImpl,
      signal,
      includeImage,
    });

    if (!response.ok) {
      throw await providerError(response);
    }

    const payload = await response.json().catch(() => null);
    const result = parseProductStudioResult(readCompletionContent(payload));
    if (!includeImage) {
      delete result.imageAlt;
    }

    return result;
  } catch (error) {
    throw toStudioError(error);
  }
};
