import mongoose from "mongoose";
import { env } from "@/config/env.config";
import { logger } from "@/config/logger";

export const databaseConnection = async () => {
  try {
    await mongoose.connect(env.MONGO_URI);
    logger.info("Database Connected");

    const client =
      mongoose.connection.getClient?.() ??
      (mongoose.connection as { client?: unknown }).client;

    if (client && typeof (client as { on?: unknown }).on === "function") {
      const slowThresholdMs = 500;

      (
        client as {
          on: (event: string, listener: (event: any) => void) => void;
        }
      ).on("commandSucceeded", (event) => {
        if (
          typeof event?.duration === "number" &&
          event.duration >= slowThresholdMs
        ) {
          logger.warn(
            {
              command: event.commandName,
              collection:
                event.command?.find ||
                event.command?.aggregate ||
                event.command?.update ||
                event.command?.insert,
              durationMs: event.duration,
            },
            "Slow MongoDB command",
          );
        }
      });

      (
        client as {
          on: (event: string, listener: (event: any) => void) => void;
        }
      ).on("commandFailed", (event) => {
        logger.error(
          {
            command: event.commandName,
            durationMs: event.duration,
            failure: event.failure?.message,
          },
          "MongoDB command failed",
        );
      });
    }
  } catch (error) {
    logger.error(error, "Database Connection Error");
  }
};

mongoose.connection.on("error", (error) => {
  logger.error(error, "Mongoose Connection Error");
});
