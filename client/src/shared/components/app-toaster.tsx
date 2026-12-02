import { Toaster } from "sonner";

/** `richColors` stays off so the custom properties in index.css win. */
export function AppToaster() {
  return (
    <Toaster
      position="top-center"
      theme="light"
      toastOptions={{
        classNames: {
          toast: "font-body text-foreground",
          title: "font-body",
          description: "font-body",
        },
      }}
    />
  );
}
