import type { RefObject } from "react";

import { Sparkles } from "lucide-react";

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
      className="bg-brand-orange text-primary-foreground hover:bg-brand-orange-glow fixed right-5 bottom-5 z-40 flex size-14 items-center justify-center rounded-full shadow-[0_8px_32px_-8px_hsl(var(--brand-orange)/0.45)] transition-[transform,background-color] duration-200 hover:scale-105 active:scale-95"
    >
      <Sparkles size={22} aria-hidden="true" />
    </button>
  );
}
