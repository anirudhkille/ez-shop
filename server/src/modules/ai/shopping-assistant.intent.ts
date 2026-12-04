import { getAiConfig, type AiConfig } from "@/modules/ai/ai.config";
import {
  shoppingIntentSchema,
  type AssistantMessage,
  type ShoppingIntent,
} from "@/modules/ai/ai.schema";
import { AppError } from "@/utils/app-error";

import {
  providerError,
  toServiceError,
  withTimeout,
} from "./shopping-assistant.provider";

const INTENT_SYSTEM_PROMPT = `You extract shopping intent for EZ Shop.
Return JSON only with this shape:
{"searchTerms":["running shoes"]}
Rules:
- searchTerms: 2-5 short product or category search keywords, for example "running shoes" or "leather wallet".
- Include gender only when the shopper states it: "men", "women", or "unisex".
- Include minPrice and/or maxPrice as INR numbers only when the shopper states a budget.
- Omit keys you cannot fill from the shopper's messages. Do not emit null or zero placeholders.
Do not add commentary or markdown.`;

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

export const getLatestUserMessage = (messages: AssistantMessage[]) => {
  return (
    [...messages]
      .reverse()
      .find((message) => message.role === "user")
      ?.content.trim() ?? ""
  );
};

const fallbackIntent = (fallbackText: string): ShoppingIntent => {
  const term = fallbackText.trim().slice(0, 80);

  return { searchTerms: term ? [term] : [] };
};

export const parseShoppingIntent = (
  content: string,
  fallbackText: string,
): ShoppingIntent => {
  const fenced = content.trim().match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : content.trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    return fallbackIntent(fallbackText);
  }

  const result = shoppingIntentSchema.safeParse(parsed);

  return result.success ? result.data : fallbackIntent(fallbackText);
};

interface IntentRequest {
  messages: AssistantMessage[];
  config: AiConfig;
  fetchImpl: typeof fetch;
  signal: AbortSignal;
  withJsonMode: boolean;
}

const requestIntentCompletion = ({
  messages,
  config,
  fetchImpl,
  signal,
  withJsonMode,
}: IntentRequest) => {
  const body: Record<string, unknown> = {
    model: config.model,
    messages: [{ role: "system", content: INTENT_SYSTEM_PROMPT }, ...messages],
    temperature: 0.2,
    max_tokens: 300,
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

export interface AssistantServiceOptions {
  config?: AiConfig;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export const extractShoppingIntent = async (
  messages: AssistantMessage[],
  options: AssistantServiceOptions = {},
): Promise<ShoppingIntent> => {
  const config = options.config ?? getAiConfig();
  const fetchImpl = options.fetchImpl ?? fetch;

  if (!config.apiKey) {
    throw new AppError(
      "The shopping assistant is not configured. Add AI_API_KEY on the server.",
      503,
    );
  }

  const signal = withTimeout(options.signal, config.timeoutMs);

  try {
    let response = await requestIntentCompletion({
      messages,
      config,
      fetchImpl,
      signal,
      withJsonMode: true,
    });

    if (response.status === 400) {
      response = await requestIntentCompletion({
        messages,
        config,
        fetchImpl,
        signal,
        withJsonMode: false,
      });
    }

    if (!response.ok) {
      throw await providerError(response);
    }

    const payload = await response.json().catch(() => null);
    const content = readCompletionContent(payload);

    return parseShoppingIntent(content, getLatestUserMessage(messages));
  } catch (error) {
    throw toServiceError(error);
  }
};
