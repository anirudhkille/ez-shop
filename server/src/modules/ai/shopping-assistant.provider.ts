import { logger } from "@/config/logger";
import { AppError } from "@/utils/app-error";

export const withTimeout = (
  signal: AbortSignal | undefined,
  timeoutMs: number,
) => {
  const timeout = AbortSignal.timeout(timeoutMs);

  return signal ? AbortSignal.any([signal, timeout]) : timeout;
};

const providerErrorMessage = (status: number, detail: string) => {
  const normalized = detail.toLowerCase();

  if (
    normalized.includes("api key") ||
    normalized.includes("authorization header")
  ) {
    return "AI_API_KEY is invalid, expired, or not allowed for this model.";
  }

  if (
    normalized.includes("model is not specified") ||
    normalized.includes("model not found") ||
    normalized.includes("is not found for api version")
  ) {
    return "AI_MODEL is missing or not available for this API key.";
  }

  if (normalized.includes("location is not supported")) {
    return "The AI provider does not support requests from this server's region.";
  }

  if (status === 401 || status === 403) {
    return "The AI provider rejected the server credentials.";
  }

  if (status === 429) {
    return "The AI provider rate limit was reached. Please try again shortly.";
  }

  return `AI provider request failed (${status}).`;
};

export const providerError = async (response: Response) => {
  const detail = await response.text().catch(() => "");

  logger.warn(
    { status: response.status, detail: detail.slice(0, 500) },
    "AI shopping assistant provider request failed",
  );

  return new AppError(
    providerErrorMessage(response.status, detail),
    response.status === 429 ? 503 : 502,
  );
};

export const toServiceError = (error: unknown) => {
  if (error instanceof AppError) return error;

  if (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  ) {
    return new AppError("AI request timed out. Please try again.", 504);
  }

  return new AppError("AI provider is unavailable. Please try again.", 502);
};
