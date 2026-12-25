import express from "express";
import swaggerUi from "swagger-ui-express";

import { swaggerDocument } from "./swagger-document";

/**
 * API reference served at `/api/docs` (UI) and `/api/docs/json` (raw OpenAPI).
 * The document is generated from the route files by `bun run docs`.
 */
export const docsRouter = express.Router();

docsRouter.get("/json", (_req, res) => {
  res.json(swaggerDocument);
});

docsRouter.use(
  "/",
  swaggerUi.serve,
  swaggerUi.setup(swaggerDocument, {
    customSiteTitle: "EZ Shop API Docs",
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: "none",
      displayRequestDuration: true,
    },
  }),
);
