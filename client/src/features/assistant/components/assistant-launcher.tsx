import type { RefObject } from "react";

import { MessageCircle } from "lucide-react";

type AssistantLauncherProps = {
  open: boolean;
  onOpen: () => void;
  panelId: string;
  buttonRef: RefObject<HTMLButtonElement | null>;
};

export function AssistantLauncher({
  open,
  onOpen,
  panelId,
  buttonRef,
}: AssistantLauncherProps) {
  if (open) return null;

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onOpen}
      aria-label="Open AI shopping assistant"
      aria-expanded={open}
      aria-controls={panelId}
      className="bg-brand-orange text-primary-foreground hover:bg-brand-orange-glow fixed right-5 bottom-5 z-40 flex size-14 items-center justify-center rounded-full transition-[background-color,opacity] duration-200 active:opacity-60"
    >
      <MessageCircle size={22} aria-hidden="true" />
    </button>
  );
}
