import { useCallback, useRef, useState } from "react";

import { AssistantLauncher } from "./assistant-launcher";
import { AssistantPanel } from "./assistant-panel";

const PANEL_ID = "shopping-assistant-panel";

export function ShoppingAssistant() {
  const [open, setOpen] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);

  const handleOpen = useCallback(() => setOpen(true), []);
  const handleClose = useCallback(() => setOpen(false), []);

  return (
    <>
      <AssistantLauncher
        open={open}
        onOpen={handleOpen}
        panelId={PANEL_ID}
        buttonRef={launcherRef}
      />
      <AssistantPanel
        open={open}
        onClose={handleClose}
        panelId={PANEL_ID}
        launcherRef={launcherRef}
      />
    </>
  );
}
