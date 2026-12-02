import { env } from "@/config/env.config";

export interface AiConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  visionEnabled: boolean;
  timeoutMs: number;
}

export const getAiConfig = (): AiConfig => ({
  apiKey: env.AI_API_KEY,
  baseUrl: env.AI_BASE_URL,
  model: env.AI_MODEL,
  visionEnabled: env.AI_VISION_ENABLED,
  timeoutMs: env.AI_TIMEOUT_MS,
});
