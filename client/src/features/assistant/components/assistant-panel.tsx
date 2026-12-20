import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { ArrowUp, MessageCircle, Square, Trash2, X } from "lucide-react";

import {
  MAX_MESSAGE_LENGTH,
  useAssistantChat,
} from "../hooks/use-assistant-chat";
import { AssistantMessage } from "./assistant-message";

type AssistantPanelProps = {
  open: boolean;
  onClose: () => void;
  panelId: string;
  launcherRef: RefObject<HTMLButtonElement | null>;
};

const SUGGESTED_PROMPTS = [
  "Find running shoes under ₹5,000",
  "What's good for a wedding?",
  "Do you have size 9 in stock?",
  "What is your return policy?",
];

function AssistantHeader({
  onClear,
  onClose,
}: {
  onClear: () => void;
  onClose: () => void;
}) {
  return (
    <header className="border-brand-border flex items-start justify-between gap-3 border-b px-4 py-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="bg-brand-orange/15 text-brand-orange flex size-9 shrink-0 items-center justify-center rounded-full">
          <MessageCircle size={17} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-foreground truncate text-lg leading-tight font-bold tracking-wide">
            EZ Shop Assistant
          </h2>
          <p className="font-body text-muted-foreground truncate text-xs">
            Product help in seconds
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear chat"
          title="Clear chat"
          className="text-muted-foreground hover:text-foreground hover:bg-muted flex size-8 items-center justify-center rounded-full transition-colors duration-150"
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close assistant"
          className="text-muted-foreground hover:text-foreground hover:bg-muted flex size-8 items-center justify-center rounded-full transition-colors duration-150"
        >
          <X size={17} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}

function AssistantEmptyState({
  onPrompt,
  disabled,
}: {
  onPrompt: (prompt: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-8 text-center">
      <span className="bg-brand-orange/10 text-brand-orange mb-4 flex size-14 items-center justify-center rounded-full">
        <MessageCircle size={26} aria-hidden="true" />
      </span>
      <h3 className="font-display text-foreground text-xl font-bold tracking-wide">
        How can I help?
      </h3>
      <p className="font-body text-muted-foreground mt-1 max-w-65 text-sm leading-relaxed">
        Ask about products, sizes, styles, or store policies.
      </p>

      <div className="mt-6 grid w-full gap-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onPrompt(prompt)}
            className="font-body border-brand-border bg-background/40 text-muted-foreground hover:border-brand-orange/40 hover:text-foreground rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}

function AssistantComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  isStreaming,
  textareaRef,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  isStreaming: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const canSend = value.trim().length > 0 && !isStreaming;

  return (
    <div className="border-brand-border border-t p-3">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className="border-brand-border bg-background/60 focus-within:border-brand-orange/50 flex items-end gap-2 rounded-2xl border p-2 transition-colors duration-150"
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              onSubmit();
            }
          }}
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder="Ask about products…"
          aria-label="Message the shopping assistant"
          className="font-body text-foreground placeholder:text-muted-foreground/50 max-h-28 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm leading-relaxed outline-none"
        />

        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop response"
            className="bg-muted text-foreground hover:bg-muted/80 flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-150"
          >
            <Square size={13} fill="currentColor" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            className="bg-brand-orange text-primary-foreground hover:bg-brand-orange-glow flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowUp size={17} aria-hidden="true" />
          </button>
        )}
      </form>

      <p className="font-body text-muted-foreground/50 mt-1.5 text-center text-[10px]">
        AI responses may be inaccurate. Check product details before buying.
      </p>
    </div>
  );
}

export function AssistantPanel({
  open,
  onClose,
  panelId,
  launcherRef,
}: AssistantPanelProps) {
  const { messages, isStreaming, sendMessage, stop, clear } =
    useAssistantChat();
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  const lastMessage = messages[messages.length - 1];
  const lastContent = lastMessage?.content ?? "";
  const lastProductCount = lastMessage?.products?.length ?? 0;

  const handleSubmit = useCallback(() => {
    const text = input.trim();
    if (!text || isStreaming) return;

    setInput("");
    void sendMessage(text);
  }, [input, isStreaming, sendMessage]);

  const handlePrompt = useCallback(
    (prompt: string) => {
      if (isStreaming) return;
      void sendMessage(prompt);
    },
    [isStreaming, sendMessage]
  );

  const handleClear = useCallback(() => {
    clear();
    setInput("");
    textareaRef.current?.focus();
  }, [clear]);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      textareaRef.current?.focus();
      return;
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      launcherRef.current?.focus();
    }
  }, [open, launcherRef]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [open, messages.length, lastContent, lastProductCount]);

  if (!open) return null;

  return (
    <dialog
      open
      id={panelId}
      aria-label="Shopping assistant"
      className="bg-card text-foreground border-brand-border fixed inset-0 z-[90] m-0 flex h-dvh max-h-none w-full max-w-none flex-col overflow-hidden rounded-none border-0 p-0 shadow-none sm:inset-auto sm:right-5 sm:bottom-24 sm:h-[min(600px,calc(100dvh-8rem))] sm:w-[380px] sm:rounded-2xl sm:border"
    >
      <AssistantHeader onClear={handleClear} onClose={onClose} />

      <div
        ref={scrollRef}
        aria-live="polite"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4"
      >
        {messages.length === 0 ? (
          <AssistantEmptyState onPrompt={handlePrompt} disabled={isStreaming} />
        ) : (
          <div className="space-y-4">
            {messages.map((message, index) => (
              <AssistantMessage
                key={message.id}
                message={message}
                isPending={isStreaming && index === messages.length - 1}
                onProductNavigate={onClose}
              />
            ))}
          </div>
        )}
      </div>

      <AssistantComposer
        value={input}
        onChange={setInput}
        onSubmit={handleSubmit}
        onStop={stop}
        isStreaming={isStreaming}
        textareaRef={textareaRef}
      />
    </dialog>
  );
}
