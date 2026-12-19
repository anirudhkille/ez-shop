import mongoose from "mongoose";

let appReady = false;

export const setAppReady = (ready: boolean): void => {
  appReady = ready;
};

export const isAppReady = (): boolean => appReady;

/** Test helper: readiness is process-global by design. */
export const resetAppReady = (): void => {
  appReady = false;
};

export const isDatabaseConnected = (
  readyState: number = mongoose.connection.readyState,
): boolean => readyState === 1;

export const describeDatabaseState = (readyState: number): string => {
  switch (readyState) {
    case 0:
      return "disconnected";
    case 1:
      return "connected";
    case 2:
      return "connecting";
    case 3:
      return "disconnecting";
    default:
      return "unknown";
  }
};

export const getAppVersion = (
  env: Record<string, string | undefined> = process.env,
): string => {
  const version = env.APP_VERSION?.trim() || env.npm_package_version?.trim();

  return version && version.length > 0 ? version : "1.0.0";
};

export const buildDatabaseHealth = (
  readyState: number = mongoose.connection.readyState,
) => ({
  state: describeDatabaseState(readyState),
  readyState,
  connected: isDatabaseConnected(readyState),
});

export const isServerReady = (readyState: number): boolean =>
  isAppReady() && isDatabaseConnected(readyState);
