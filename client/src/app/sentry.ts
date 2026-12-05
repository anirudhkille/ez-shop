import type * as Sentry from "@sentry/react";
import type { CaptureContext } from "@sentry/react";

type SentryModule = typeof Sentry;
type SentryUser = { id: string } | null;

const dsn = import.meta.env.VITE_SENTRY_DSN;
const sampleRate = Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE ?? 0);

const sentryEnabled = import.meta.env.PROD && Boolean(dsn);

let sentryPromise: Promise<SentryModule> | null = null;
let pendingUser: SentryUser = null;

function loadSentry(): Promise<SentryModule> {
  if (!sentryPromise) {
    sentryPromise = import("@sentry/react").then((sdk) => {
      if (sentryEnabled) {
        sdk.init({
          dsn,
          environment:
            import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
          release: import.meta.env.VITE_SENTRY_RELEASE,
          tracesSampleRate: Number.isFinite(sampleRate) ? sampleRate : 0,
          integrations: [
            ...(sampleRate > 0 ? [sdk.browserTracingIntegration()] : []),
          ],
        });
        sdk.setUser(pendingUser);
      }

      return sdk;
    });
  }

  return sentryPromise;
}

export const setSentryUser = (user: SentryUser) => {
  if (!sentryEnabled) return;

  pendingUser = user;

  if (!sentryPromise) return;

  void sentryPromise.then((sdk) => sdk.setUser(user)).catch(() => {});
};

export function captureException(error: unknown, context?: CaptureContext) {
  if (!sentryEnabled) return;

  void loadSentry()
    .then((sdk) => sdk.captureException(error, context))
    .catch(() => {});
}
