import type { Request, Response } from "express";

import { env } from "@/config/env.config";
import type { ShoppingAssistantInput } from "@/modules/ai/ai.schema";
import { generateProductStudio } from "@/modules/ai/services/product-studio.service";
import {
  extractShoppingIntent,
  getLatestUserMessage,
  retrieveAssistantProducts,
  streamAssistantReply,
} from "@/modules/ai/services/shopping-assistant.service";
import { AppError } from "@/utils/app-error";
import { asyncHandler } from "@/utils/async-handler";
import { sendResponse } from "@/utils/response";

export const postProductStudio = asyncHandler(
  async (req: Request, res: Response) => {
    const result = await generateProductStudio(req.body);

    return sendResponse(
      res,
      200,
      "AI product content generated successfully",
      result,
    );
  },
);

const writeSseEvent = (res: Response, event: string, data: unknown) => {
  if (res.writableEnded || res.destroyed) return;

  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
};

const toSseError = (error: unknown) => {
  if (error instanceof AppError) {
    const code =
      error.statusCode === 504
        ? "AI_TIMEOUT"
        : error.statusCode === 503 && /not configured/i.test(error.message)
          ? "AI_NOT_CONFIGURED"
          : "AI_PROVIDER_ERROR";

    return { message: error.message, code };
  }

  return {
    message: "The shopping assistant is unavailable. Please try again.",
    code: "AI_PROVIDER_ERROR",
  };
};

export const postShoppingAssistant = async (req: Request, res: Response) => {
  const missingConfig = [
    !env.AI_API_KEY.trim() && "AI_API_KEY",
    !env.AI_MODEL.trim() && "AI_MODEL",
  ].filter(Boolean);

  if (missingConfig.length > 0) {
    return sendResponse(
      res,
      503,
      `The shopping assistant is not configured. Set ${missingConfig.join(" and ")} on the server.`,
      { code: "AI_NOT_CONFIGURED" },
    );
  }

  const { messages } = req.body as ShoppingAssistantInput;
  const latestUserText = getLatestUserMessage(messages);

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const controller = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) controller.abort();
  };

  // Node emits `req` close as soon as the request body is read, so the
  // response is the correct signal for a client disconnect during streaming.
  res.on("close", onClose);

  try {
    const intent = await extractShoppingIntent(messages, {
      signal: controller.signal,
    });
    const { products, productContext } = await retrieveAssistantProducts(
      intent,
      latestUserText,
    );

    writeSseEvent(res, "meta", { products });

    const text = await streamAssistantReply({
      messages,
      products: productContext,
      signal: controller.signal,
      onToken: (chunk) => writeSseEvent(res, "token", { text: chunk }),
    });

    writeSseEvent(res, "done", { text });
  } catch (error) {
    if (!controller.signal.aborted) {
      writeSseEvent(res, "error", toSseError(error));
    }
  } finally {
    res.off("close", onClose);

    if (!res.writableEnded) res.end();
  }
};
