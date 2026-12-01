import { Sparkles, TriangleAlert } from "lucide-react";

import { cn } from "@/shared/lib/utils";

import type { TAssistantMessage } from "../types";
import { AssistantProductCard } from "./assistant-product-card";

type AssistantMessageProps = {
  message: TAssistantMessage;
  isPending?: boolean;
  onProductNavigate: () => void;
};

function TypingIndicator() {
  return (
    <div className="bg-muted/60 border-brand-border/60 inline-flex items-center gap-1 rounded-2xl rounded-tl-md border px-3.5 py-3">
      <span className="sr-only">Assistant is typing</span>
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          aria-hidden="true"
          className="bg-muted-foreground/50 size-1.5 animate-pulse rounded-full"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </div>
  );
}

export function AssistantMessage({
  message,
  isPending = false,
  onProductNavigate,
}: AssistantMessageProps) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="bg-brand-orange text-primary-foreground font-body max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5">
      <div
        className={cn(
          "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full",
          message.error
            ? "bg-amber-400/15 text-amber-400"
            : "bg-brand-orange/15 text-brand-orange"
        )}
      >
        {message.error ? (
          <TriangleAlert size={14} aria-hidden="true" />
        ) : (
          <Sparkles size={14} aria-hidden="true" />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        {message.content ? (
          <div
            className={cn(
              "font-body text-foreground rounded-2xl rounded-tl-md border px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap",
              message.error
                ? "text-foreground border-amber-400/30 bg-amber-400/10"
                : "border-brand-border/60 bg-muted/60"
            )}
          >
            {message.content}
          </div>
        ) : message.error ? null : isPending ? (
          <TypingIndicator />
        ) : null}

        {message.products && message.products.length > 0 && (
          <div className="space-y-2">
            {message.products.map((product) => (
              <AssistantProductCard
                key={product._id}
                product={product}
                onNavigate={onProductNavigate}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
