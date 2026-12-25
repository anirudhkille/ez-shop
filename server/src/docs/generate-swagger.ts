/**
 * Generates `swagger-document.ts` from the Express route files.
 *
 * It walks `app.ts`, following every mounted router (including nested routers
 * such as the security routes under `/api/admin/security`), and records each
 * route's full path, guards (`protect`, `authorize`, limiters), file uploads and
 * `validate(...)` schemas. Zod validation schemas are converted to JSON Schema
 * with zod's own `z.toJSONSchema`, so request bodies and query/path parameters
 * stay in sync with what the API actually validates.
 *
 * Run with `bun run docs` after adding or changing a route.
 */
// oxlint-disable max-lines, max-lines-per-function, complexity -- route scanner: branchy parsing logic
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";

const scriptDir = path.dirname(path.resolve(process.argv[1] ?? "."));
const SRC_ROOT = fs.existsSync(path.join(scriptDir, "..", "app.ts"))
  ? path.resolve(scriptDir, "..")
  : path.resolve(process.cwd(), "src");
const SERVER_ROOT = path.resolve(SRC_ROOT, "..");
const APP_ENTRY = path.join(SRC_ROOT, "app.ts");
const DOCS_DIR = path.join(SRC_ROOT, "docs");
const OUTPUT_FILE = path.join(DOCS_DIR, "swagger-document.ts");
const API_PORT = 7777;

/* -------------------------------------------------------------------------- */
/* Source scanning                                                            */
/* -------------------------------------------------------------------------- */

/** Returns the index just past the string literal starting at `start`. */
const skipString = (source: string, start: number): number => {
  const quote = source[start];
  let i = start + 1;

  while (i < source.length) {
    if (source[i] === "\\") {
      i += 2;
      continue;
    }
    if (source[i] === quote) return i + 1;
    i++;
  }

  return source.length;
};

/** Blanks comments and string contents (keeping quotes and offsets stable). */
const maskSource = (source: string): string => {
  const chars = source.split("");
  const blank = (from: number, to: number) => {
    for (let k = from; k < to; k++) {
      if (chars[k] !== "\n" && chars[k] !== "\r") chars[k] = " ";
    }
  };

  let i = 0;
  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1];

    if (char === "/" && next === "/") {
      const newline = source.indexOf("\n", i);
      const stop = newline === -1 ? source.length : newline;
      blank(i, stop);
      i = stop;
      continue;
    }
    if (char === "/" && next === "*") {
      const close = source.indexOf("*/", i + 2);
      const stop = close === -1 ? source.length : close + 2;
      blank(i, stop);
      i = stop;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      const stop = skipString(source, i);
      blank(i + 1, stop - 1);
      i = stop;
      continue;
    }
    i++;
  }

  return chars.join("");
};

/** Index of the `)` matching the `(` at `openIndex`, or -1. */
const findMatchingParen = (source: string, openIndex: number): number => {
  let depth = 0;
  let i = openIndex;

  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1];

    if (char === "/" && next === "/") {
      const newline = source.indexOf("\n", i);
      if (newline === -1) return -1;
      i = newline;
      continue;
    }
    if (char === "/" && next === "*") {
      const close = source.indexOf("*/", i + 2);
      if (close === -1) return -1;
      i = close + 2;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      i = skipString(source, i);
      continue;
    }
    if (char === "(") depth++;
    if (char === ")") {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }

  return -1;
};

/** Splits a call's argument list on top-level commas. */
const splitArgs = (source: string, start: number, end: number): string[] => {
  const args: string[] = [];
  let current = "";
  let depth = 0;
  let i = start;

  while (i < end) {
    const char = source[i];
    const next = source[i + 1];

    if (char === "/" && next === "/") {
      const newline = source.indexOf("\n", i);
      i = newline === -1 || newline > end ? end : newline;
      continue;
    }
    if (char === "/" && next === "*") {
      const close = source.indexOf("*/", i + 2);
      i = close === -1 ? end : close + 2;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      const stop = skipString(source, i);
      current += source.slice(i, stop);
      i = stop;
      continue;
    }
    if (char === "(" || char === "[" || char === "{") depth++;
    else if (char === ")" || char === "]" || char === "}") depth--;

    if (char === "," && depth === 0) {
      args.push(current.trim());
      current = "";
    } else {
      current += char;
    }
    i++;
  }

  if (current.trim().length > 0) args.push(current.trim());
  return args;
};

interface CallExpression {
  receiver: string;
  method: string;
  args: string[];
  index: number;
}

/** Finds `router.<method>(...)` / `app.<method>(...)` calls in source order. */
const scanCalls = (source: string): CallExpression[] => {
  const masked = maskSource(source);
  const pattern = /\b(router|app)\s*\.\s*(get|post|put|patch|delete|use)\s*\(/g;
  const calls: CallExpression[] = [];

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(masked)) !== null) {
    const openIndex = match.index + match[0].length - 1;
    const closeIndex = findMatchingParen(source, openIndex);
    if (closeIndex === -1) continue;

    calls.push({
      receiver: match[1],
      method: match[2],
      args: splitArgs(source, openIndex + 1, closeIndex),
      index: match.index,
    });
  }

  return calls;
};

/** Reads a plain string literal argument, or null for anything else. */
const asStringLiteral = (expression: string): string | null => {
  const trimmed = expression.trim();
  const quote = trimmed[0];

  if (
    trimmed.length < 2 ||
    (quote !== '"' && quote !== "'" && quote !== "`") ||
    trimmed[trimmed.length - 1] !== quote
  ) {
    return null;
  }

  const inner = trimmed.slice(1, -1);
  if (quote === "`" && inner.includes("${")) return null;

  return inner.replace(/\\(.)/g, "$1");
};

/** Comment block directly above the call at `index`, if any. */
const leadingComment = (source: string, index: number): string | null => {
  const before = source.slice(0, index).replace(/[ \t\r\n]+$/, "");

  if (before.endsWith("*/")) {
    const start = before.lastIndexOf("/*");
    if (start !== -1) {
      const text = before
        .slice(start + 2, before.length - 2)
        .split("\n")
        .map((line) => line.replace(/^\s*\*?\s?/, "").trim())
        .filter(Boolean)
        .join(" ")
        .trim();
      return text.length > 0 ? text : null;
    }
  }

  const lines: string[] = [];
  const rows = before.split("\n");
  for (let i = rows.length - 1; i >= 0; i--) {
    const match = rows[i].trim().match(/^\/\/\s?(.*)$/);
    if (!match) break;
    lines.unshift(match[1].trim());
  }

  return lines.length > 0 ? lines.join(" ") : null;
};

/* -------------------------------------------------------------------------- */
/* Imports                                                                    */
/* -------------------------------------------------------------------------- */

interface ImportBinding {
  specifier: string;
  imported: string;
}

const parseImports = (source: string): Map<string, ImportBinding> => {
  const imports = new Map<string, ImportBinding>();
  const pattern = /import\s+(?:type\s+)?([\s\S]+?)\s+from\s+["']([^"']+)["']/g;

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    const clause = match[1];
    const specifier = match[2];
    const named = clause.match(/\{([\s\S]*)\}/);

    if (named) {
      for (const part of named[1].split(",")) {
        const entry = part.trim();
        if (!entry) continue;
        const [original, alias] = entry.split(/\s+as\s+/);
        imports.set((alias ?? original).trim(), {
          specifier,
          imported: original.trim(),
        });
      }
    }

    const defaultName = clause
      .replace(/\{[\s\S]*\}/, "")
      .replace(/,/g, "")
      .trim();
    if (/^[A-Za-z_$][\w$]*$/.test(defaultName)) {
      imports.set(defaultName, { specifier, imported: "default" });
    }
  }

  return imports;
};

const resolveImport = (fromFile: string, specifier: string): string | null => {
  let base: string | null = null;

  if (specifier.startsWith("@/"))
    base = path.join(SRC_ROOT, specifier.slice(2));
  else if (specifier.startsWith(".")) {
    base = path.resolve(path.dirname(fromFile), specifier);
  }

  if (!base) return null;

  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }

  return null;
};

/* -------------------------------------------------------------------------- */
/* Middleware analysis                                                        */
/* -------------------------------------------------------------------------- */

type ValidationSource = "body" | "query" | "params";

interface ValidatorRef {
  name: string;
  source: ValidationSource;
  filePath: string | null;
}

interface UploadField {
  name: string;
  multiple: boolean;
}

interface Guards {
  protect: boolean;
  optionalAuth: boolean;
  roles: string[];
  validators: ValidatorRef[];
  uploadFields: UploadField[];
  limiters: string[];
  rawBody: boolean;
}

const emptyGuards = (): Guards => ({
  protect: false,
  optionalAuth: false,
  roles: [],
  validators: [],
  uploadFields: [],
  limiters: [],
  rawBody: false,
});

const mergeGuards = (base: Guards, extra: Guards): Guards => ({
  protect: base.protect || extra.protect,
  optionalAuth: base.optionalAuth || extra.optionalAuth,
  roles: extra.roles.length > 0 ? extra.roles : base.roles,
  validators: [...base.validators, ...extra.validators],
  uploadFields:
    extra.uploadFields.length > 0 ? extra.uploadFields : base.uploadFields,
  limiters: [...new Set([...base.limiters, ...extra.limiters])],
  rawBody: base.rawBody || extra.rawBody,
});

const LIMITERS = new Set([
  "apiLimiter",
  "authLimiter",
  "adminAuthLimiter",
  "mapboxLimiter",
  "aiLimiter",
]);

const analyzeMiddleware = (
  args: string[],
  resolveSchema: (name: string) => string | null,
): Guards => {
  const guards = emptyGuards();

  for (const rawArg of args) {
    const expression = rawArg.trim();

    if (expression === "protect") {
      guards.protect = true;
      continue;
    }
    if (expression === "optionalAuth") {
      guards.optionalAuth = true;
      continue;
    }

    const authorizeMatch = expression.match(
      /^authorize\(\s*\[([\s\S]*)\]\s*\)$/,
    );
    if (authorizeMatch) {
      guards.roles = [...authorizeMatch[1].matchAll(/["']([^"']+)["']/g)].map(
        (match) => match[1],
      );
      continue;
    }

    const validateMatch = expression.match(
      /^validate\(\s*([A-Za-z_$][\w$]*)\s*(?:,\s*["'](body|query|params)["']\s*)?\)$/,
    );
    if (validateMatch) {
      guards.validators.push({
        name: validateMatch[1],
        source: (validateMatch[2] as ValidationSource | undefined) ?? "body",
        filePath: resolveSchema(validateMatch[1]),
      });
      continue;
    }

    const singleUpload = expression.match(
      /^upload\.single\(\s*["']([^"']+)["']\s*\)$/,
    );
    if (singleUpload) {
      guards.uploadFields.push({ name: singleUpload[1], multiple: false });
      continue;
    }

    const arrayUpload = expression.match(
      /^upload\.array\(\s*["']([^"']+)["']\s*(?:,\s*\d+\s*)?\)$/,
    );
    if (arrayUpload) {
      guards.uploadFields.push({ name: arrayUpload[1], multiple: true });
      continue;
    }

    const fieldsUpload = expression.match(
      /^upload\.fields\(\s*\[([\s\S]*)\]\s*\)$/,
    );
    if (fieldsUpload) {
      for (const fieldMatch of fieldsUpload[1].matchAll(/\{([^}]*)\}/g)) {
        const name = fieldMatch[1].match(/name:\s*["']([^"']+)["']/)?.[1];
        if (!name) continue;
        const maxCount = Number(
          fieldMatch[1].match(/maxCount:\s*(\d+)/)?.[1] ?? "1",
        );
        guards.uploadFields.push({ name, multiple: maxCount > 1 });
      }
      continue;
    }

    if (LIMITERS.has(expression)) {
      guards.limiters.push(expression);
      continue;
    }

    if (/^express\.raw\(/.test(expression)) {
      guards.rawBody = true;
    }
  }

  return guards;
};

/* -------------------------------------------------------------------------- */
/* Route collection                                                           */
/* -------------------------------------------------------------------------- */

interface CollectedOperation {
  method: string;
  path: string;
  tag: string;
  guards: Guards;
  handlerName: string | null;
  description: string | null;
  file: string;
}

const TAG_NAMES: Record<string, string> = {
  address: "Address",
  admin: "Admin",
  "admin-ops": "Admin operations",
  ai: "AI",
  cart: "Cart",
  category: "Category",
  coupon: "Coupon",
  inventory: "Inventory",
  invoice: "Invoice",
  mapbox: "Mapbox",
  newsletter: "Newsletter",
  order: "Order",
  outbox: "Internal jobs",
  payment: "Payment",
  product: "Product",
  return: "Returns",
  review: "Review",
  security: "Security",
  upload: "Upload",
  user: "User",
  wishlist: "Wishlist",
  webhook: "Webhook",
};

const TAG_DESCRIPTIONS: Record<string, string> = {
  Address: "Saved shipping addresses for the signed-in customer.",
  Admin: "Staff authentication and profile.",
  "Admin operations":
    "Dashboard overview, order triage, bulk status changes and audit logs.",
  AI: "AI shopping assistant and the admin product studio.",
  Cart: "Server-backed cart for signed-in customers.",
  Category: "Product categories.",
  Coupon: "Discount codes: preview at checkout, manage as an admin.",
  Inventory: "Stock health, demand forecasts and reorder planning.",
  Invoice: "PDF invoices for orders.",
  Mapbox: "Address autocomplete and geocoding.",
  Newsletter: "Mailing list subscriptions.",
  Order: "Checkout orders, tracking and admin order management.",
  "Internal jobs": "Secret-protected endpoints for the outbox worker.",
  Payment: "Stripe checkout sessions and payment intents.",
  Product: "Catalogue browsing, search, facets and admin CRUD.",
  Returns: "Return requests, photos, status flow and refunds.",
  Review: "Product reviews.",
  Security: "Session, lockout and security-event administration.",
  Upload: "Image uploads to object storage.",
  User: "Customer accounts, sessions, Google OAuth and admin user management.",
  Webhook: "Stripe event delivery.",
  Health: "Liveness and readiness probes.",
};

const humanize = (name: string): string => {
  const spaced = name
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();

  return spaced.length === 0 ? name : spaced[0].toUpperCase() + spaced.slice(1);
};

const tagForFile = (filePath: string): string => {
  const relative = path.relative(SRC_ROOT, filePath).split(path.sep).join("/");
  const moduleMatch = relative.match(/^modules\/([^/]+)\//);

  if (moduleMatch) {
    return TAG_NAMES[moduleMatch[1]] ?? humanize(moduleMatch[1]);
  }
  if (relative.startsWith("webhook/")) return TAG_NAMES.webhook;
  if (relative === "app.ts") return "Health";
  return "General";
};

const joinPaths = (prefix: string, routePath: string): string => {
  const joined = `${prefix}/${routePath}`
    .replace(/\/+/g, "/")
    .replace(/\/$/, "");
  return joined.length === 0 ? "/" : joined;
};

const toOpenApiPath = (expressPath: string): string =>
  expressPath.replace(/:([A-Za-z0-9_]+)\??/g, "{$1}");

const operations: CollectedOperation[] = [];
const visited = new Set<string>();

const processFile = async (
  filePath: string,
  prefix: string,
  inherited: Guards,
  depth = 0,
): Promise<void> => {
  if (filePath.startsWith(DOCS_DIR)) return;
  const visitKey = `${filePath}|${prefix}`;
  if (depth > 6 || visited.has(visitKey)) return;
  visited.add(visitKey);

  const source = fs.readFileSync(filePath, "utf8");
  const imports = parseImports(source);
  const resolveSchema = (name: string): string | null => {
    const binding = imports.get(name);
    if (!binding) return null;
    return resolveImport(filePath, binding.specifier);
  };

  const tag = tagForFile(filePath);
  let currentGuards = inherited;

  for (const call of scanCalls(source)) {
    if (call.method === "use") {
      const mountPath =
        call.args[0] !== undefined ? asStringLiteral(call.args[0]) : null;
      const rest = mountPath === null ? call.args : call.args.slice(1);
      const guards = analyzeMiddleware(rest, resolveSchema);

      if (mountPath === null) {
        currentGuards = mergeGuards(currentGuards, guards);
        continue;
      }

      for (const arg of rest) {
        const binding = imports.get(arg.trim());
        if (!binding) continue;
        const resolved = resolveImport(filePath, binding.specifier);
        if (!resolved) continue;
        await processFile(
          resolved,
          joinPaths(prefix, mountPath),
          mergeGuards(currentGuards, guards),
          depth + 1,
        );
      }
      continue;
    }

    const routePath =
      call.args[0] !== undefined ? asStringLiteral(call.args[0]) : null;
    if (routePath === null) continue;

    const guards = analyzeMiddleware(call.args.slice(1), resolveSchema);
    const lastArg = call.args[call.args.length - 1] ?? "";
    const handlerName = /^[A-Za-z_$][\w$]*$/.test(lastArg.trim())
      ? lastArg.trim()
      : null;
    const expressPath = joinPaths(prefix, routePath);

    operations.push({
      method: call.method,
      path: toOpenApiPath(expressPath),
      tag,
      guards: mergeGuards(currentGuards, guards),
      handlerName,
      description: leadingComment(source, call.index),
      file: filePath,
    });
  }
};

/* -------------------------------------------------------------------------- */
/* Zod schemas                                                                */
/* -------------------------------------------------------------------------- */

type JsonSchema = Record<string, unknown>;

const importedSchemas = new Map<string, Record<string, unknown> | null>();
const jsonSchemas = new Map<string, JsonSchema | null>();

const loadSchemaExport = async (
  filePath: string,
  exportName: string,
): Promise<unknown> => {
  if (!importedSchemas.has(filePath)) {
    try {
      const module = (await import(pathToFileURL(filePath).href)) as Record<
        string,
        unknown
      >;
      importedSchemas.set(filePath, module);
    } catch (error) {
      console.warn(
        `Could not import ${path.relative(SERVER_ROOT, filePath)}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      importedSchemas.set(filePath, null);
    }
  }

  return importedSchemas.get(filePath)?.[exportName];
};

const toJsonSchema = async (
  filePath: string | null,
  exportName: string,
): Promise<JsonSchema | null> => {
  if (!filePath) return null;

  const cacheKey = `${filePath}#${exportName}`;
  if (jsonSchemas.has(cacheKey)) return jsonSchemas.get(cacheKey) ?? null;

  let result: JsonSchema | null = null;
  try {
    const schema = await loadSchemaExport(filePath, exportName);
    if (schema) {
      result = z.toJSONSchema(schema as z.ZodType, {
        target: "openapi-3.0",
        io: "input",
        // JSON Schema has no date type; document dates as ISO strings.
        unrepresentable: (context) =>
          context.zodSchema._zod.def.type === "date"
            ? { type: "string", format: "date-time" }
            : "throw",
      }) as JsonSchema;
      delete result.$schema;
    }
  } catch (error) {
    console.warn(
      `Could not convert schema ${exportName}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  jsonSchemas.set(cacheKey, result);
  return result;
};

const schemaProperties = (
  schema: JsonSchema | null,
): Record<string, JsonSchema> => {
  const properties = schema?.properties;
  return properties && typeof properties === "object"
    ? (properties as Record<string, JsonSchema>)
    : {};
};

const schemaRequired = (schema: JsonSchema | null): string[] =>
  Array.isArray(schema?.required)
    ? schema.required.filter(
        (value): value is string => typeof value === "string",
      )
    : [];

/* -------------------------------------------------------------------------- */
/* Operation building                                                         */
/* -------------------------------------------------------------------------- */

interface OperationOverride {
  summary?: string;
  description?: string;
  security?: Array<Record<string, string[]>>;
  responses?: Record<string, Record<string, unknown> | null>;
}

const jsonResponse = (schemaRef: string) => ({
  content: {
    "application/json": {
      schema: { $ref: `#/components/schemas/${schemaRef}` },
    },
  },
});

const textResponse = (description: string, example?: string) => ({
  description,
  content: {
    "text/plain": {
      schema: { type: "string", ...(example ? { example } : {}) },
    },
  },
});

const OPERATION_OVERRIDES: Record<string, OperationOverride> = {
  "GET /api/health": {
    summary: "Health check",
    description:
      "Reports uptime, rate-limit/cache backend health, database state, readiness and version.",
    responses: {
      "200": {
        description: "Server is running",
        ...jsonResponse("HealthResponse"),
      },
    },
  },
  "GET /api/health/live": {
    summary: "Liveness probe",
    description: "Process-only check that never touches MongoDB or Redis.",
    responses: {
      "200": {
        description: "Server is alive",
        ...jsonResponse("HealthResponse"),
      },
    },
  },
  "GET /api/health/ready": {
    summary: "Readiness probe",
    description:
      "Returns 200 when the process is ready to take traffic, 503 otherwise.",
    responses: {
      "200": {
        description: "Server is ready",
        ...jsonResponse("HealthResponse"),
      },
      "503": {
        description: "Server is not ready",
        ...jsonResponse("HealthResponse"),
      },
    },
  },
  "POST /api/webhook": {
    summary: "Stripe webhook",
    description:
      "Verifies the Stripe signature over the raw request body and reconciles checkout, payment and refund events. Point a Stripe endpoint at this URL.",
    security: [{ stripeSignature: [] }],
    responses: {
      "200": textResponse("Event accepted", "OK"),
      "400": textResponse("Invalid Stripe signature or payload"),
      "409": textResponse("Event is already being processed; retry later"),
      "500": textResponse("Webhook processing error"),
    },
  },
  "POST /api/internal/jobs/drain": {
    summary: "Drain the outbox",
    description:
      "Processes pending outbox messages. Requires the shared secret header; returns 503 when no secret is configured.",
    security: [{ internalJobSecret: [] }],
    responses: {
      "401": { $ref: "#/components/responses/Unauthorized" },
      "503": {
        description: "Internal job processing is not configured",
        ...jsonResponse("ApiError"),
      },
    },
  },
  "POST /api/ai/shopping-assistant": {
    description:
      "Streams a grounded reply over Server-Sent Events (`meta`, `token`, `done` events). Returns 503 until AI_API_KEY is configured.",
    responses: {
      "200": {
        description: "Server-Sent Events stream",
        content: {
          "text/event-stream": {
            schema: { type: "string" },
            example:
              'event: token\ndata: {"text":"..."}\n\nevent: done\ndata: {}\n\n',
          },
        },
      },
      "503": { description: "AI is not configured" },
    },
  },
  "GET /api/invoice/:orderId/download": {
    summary: "Download invoice PDF",
    responses: {
      "200": {
        description: "Invoice PDF",
        content: {
          "application/pdf": { schema: { type: "string", format: "binary" } },
        },
      },
    },
  },
  "GET /api/user/google": {
    summary: "Start Google OAuth",
    description: "Redirects the browser to Google's consent screen.",
    responses: {
      "200": null,
      "302": {
        description: "Redirect to Google",
        headers: {
          Location: {
            description: "Google consent URL",
            schema: { type: "string" },
          },
        },
      },
    },
  },
  "GET /api/user/google/callback": {
    summary: "Google OAuth callback",
    description:
      "Exchanges the authorization code, sets the session cookies and redirects back to the storefront or app.",
    responses: {
      "200": null,
      "302": {
        description: "Redirect back to the client",
        headers: {
          Location: { description: "Client URL", schema: { type: "string" } },
        },
      },
    },
  },
  "GET /api/user/refresh": {
    summary: "Refresh access token (web)",
    description:
      "Rotates the refresh cookie and issues a new access token. Requires the `refreshToken` httpOnly cookie set at login.",
    security: [{ cookieAuth: [] }],
  },
};

const buildSecurity = (
  guards: Guards,
): Array<Record<string, string[]>> | null => {
  if (guards.protect) return [{ bearerAuth: [] }];
  if (guards.optionalAuth) return [{ bearerAuth: [] }, {}];
  return null;
};

const buildParameters = async (
  operation: CollectedOperation,
): Promise<Record<string, unknown>[]> => {
  const parameters: Record<string, unknown>[] = [];
  const pathParams = [...operation.path.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(
    (match) => match[1],
  );

  for (const name of pathParams) {
    let schema: JsonSchema = { type: "string" };

    for (const validator of operation.guards.validators) {
      if (validator.source !== "params") continue;
      const json = await toJsonSchema(validator.filePath, validator.name);
      const property = schemaProperties(json)[name];
      if (property) schema = property;
    }

    parameters.push({ name, in: "path", required: true, schema });
  }

  for (const validator of operation.guards.validators) {
    if (validator.source !== "query") continue;
    const json = await toJsonSchema(validator.filePath, validator.name);
    const required = new Set(schemaRequired(json));

    for (const [name, schema] of Object.entries(schemaProperties(json))) {
      parameters.push({
        name,
        in: "query",
        required: required.has(name),
        schema,
        ...(typeof schema.description === "string"
          ? { description: schema.description }
          : {}),
      });
    }
  }

  return parameters;
};

const buildRequestBody = async (
  operation: CollectedOperation,
): Promise<Record<string, unknown> | null> => {
  const bodyValidators = operation.guards.validators.filter(
    (validator) => validator.source === "body",
  );
  const uploadFields = operation.guards.uploadFields;

  if (uploadFields.length > 0) {
    const properties: Record<string, JsonSchema> = {};
    const required: string[] = [];

    for (const validator of bodyValidators) {
      const json = await toJsonSchema(validator.filePath, validator.name);
      Object.assign(properties, schemaProperties(json));
      required.push(...schemaRequired(json));
    }

    for (const field of uploadFields) {
      properties[field.name] = field.multiple
        ? { type: "array", items: { type: "string", format: "binary" } }
        : { type: "string", format: "binary" };
      if (!required.includes(field.name)) required.push(field.name);
    }

    return {
      required: required.length > 0,
      content: {
        "multipart/form-data": {
          schema: {
            type: "object",
            properties,
            ...(required.length > 0 ? { required } : {}),
          },
        },
      },
    };
  }

  if (bodyValidators.length > 0) {
    const validator = bodyValidators[0];
    const json = await toJsonSchema(validator.filePath, validator.name);

    return {
      required: true,
      content: {
        "application/json": {
          schema: json ?? {
            type: "object",
            description: `Validated by ${validator.name}`,
          },
        },
      },
    };
  }

  if (operation.guards.rawBody) {
    return {
      required: true,
      content: { "application/json": { schema: { type: "object" } } },
    };
  }

  return null;
};

const buildResponses = (
  operation: CollectedOperation,
): Record<string, unknown> => {
  const responses: Record<string, unknown> = {
    "200": { description: "Success", ...jsonResponse("ApiResponse") },
  };

  if (operation.guards.validators.length > 0) {
    responses["400"] = { $ref: "#/components/responses/ValidationError" };
  }
  if (operation.guards.protect) {
    responses["401"] = { $ref: "#/components/responses/Unauthorized" };
  }
  if (operation.guards.roles.length > 0) {
    responses["403"] = { $ref: "#/components/responses/Forbidden" };
  }
  if (operation.path.includes("{")) {
    responses["404"] = { $ref: "#/components/responses/NotFound" };
  }
  if (operation.guards.limiters.length > 0) {
    responses["429"] = { $ref: "#/components/responses/TooManyRequests" };
  }
  responses["500"] = { $ref: "#/components/responses/InternalServerError" };

  const override =
    OPERATION_OVERRIDES[`${operation.method.toUpperCase()} ${operation.path}`];
  for (const [status, response] of Object.entries(override?.responses ?? {})) {
    if (response === null) delete responses[status];
    else responses[status] = response;
  }

  return responses;
};

const buildOperation = async (
  operation: CollectedOperation,
): Promise<Record<string, unknown>> => {
  const override =
    OPERATION_OVERRIDES[
      `${operation.method.toUpperCase()} ${operation.path}`
    ] ?? {};
  const parameters = await buildParameters(operation);
  const requestBody = await buildRequestBody(operation);
  const security = override.security ?? buildSecurity(operation.guards);
  const summary =
    override.summary ??
    (operation.handlerName
      ? humanize(operation.handlerName)
      : `${operation.method.toUpperCase()} ${operation.path}`);
  const description = override.description ?? operation.description ?? null;
  const roleNote =
    operation.guards.roles.length > 0
      ? `Requires role: ${operation.guards.roles.join(", ")}.`
      : null;
  const fullDescription = [description, roleNote].filter(Boolean).join(" ");

  return {
    tags: [operation.tag],
    summary,
    ...(fullDescription ? { description: fullDescription } : {}),
    ...(parameters.length > 0 ? { parameters } : {}),
    ...(requestBody ? { requestBody } : {}),
    ...(security ? { security } : {}),
    responses: buildResponses(operation),
    ...(operation.guards.roles.length > 0
      ? { "x-required-roles": operation.guards.roles }
      : {}),
  };
};

/* -------------------------------------------------------------------------- */
/* Document                                                                   */
/* -------------------------------------------------------------------------- */

const serverPackage = JSON.parse(
  fs.readFileSync(path.join(SERVER_ROOT, "package.json"), "utf8"),
) as { version?: string };

const apiResponseSchema = {
  type: "object",
  required: ["success", "message", "data"],
  properties: {
    success: { type: "boolean", example: true },
    message: { type: "string", example: "My orders fetched successfully" },
    data: {
      description: "Endpoint payload. The shape varies per endpoint.",
    },
    pagination: { $ref: "#/components/schemas/Pagination" },
  },
};

const apiErrorSchema = {
  type: "object",
  required: ["success", "message", "data"],
  properties: {
    success: { type: "boolean", example: false },
    message: { type: "string", example: "Invalid or expired reset token" },
    data: {
      type: "object",
      properties: {
        code: { type: "string", example: "API_ERROR" },
        details: {
          type: "array",
          items: {
            type: "object",
            properties: {
              field: { type: "string", example: "email" },
              message: { type: "string", example: "Invalid email" },
            },
          },
        },
      },
    },
  },
};

const errorResponse = (
  description: string,
  example: Record<string, unknown>,
) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ApiError" },
      example,
    },
  },
});

const components = {
  securitySchemes: {
    bearerAuth: {
      type: "http",
      scheme: "bearer",
      bearerFormat: "JWT",
      description:
        "JWT access token (15 min) from `POST /api/user/login` or `POST /api/admin/login`. Send it as `Authorization: Bearer <token>`.",
    },
    cookieAuth: {
      type: "apiKey",
      in: "cookie",
      name: "refreshToken",
      description: "httpOnly refresh cookie set at login (7-day rotation).",
    },
    internalJobSecret: {
      type: "apiKey",
      in: "header",
      name: "x-internal-job-secret",
      description: "Shared secret for internal job endpoints.",
    },
    stripeSignature: {
      type: "apiKey",
      in: "header",
      name: "Stripe-Signature",
      description: "Stripe's signature over the raw request body.",
    },
  },
  schemas: {
    ApiResponse: apiResponseSchema,
    ApiError: apiErrorSchema,
    Pagination: {
      type: "object",
      properties: {
        total: { type: "integer", example: 42 },
        page: { type: "integer", example: 1 },
        limit: { type: "integer", example: 10 },
        totalPages: { type: "integer", example: 5 },
      },
    },
    HealthResponse: {
      type: "object",
      properties: {
        success: { type: "boolean", example: true },
        message: { type: "string", example: "Server is running" },
        data: {
          type: "object",
          properties: {
            status: { type: "string", example: "ok" },
            uptime: { type: "number", example: 1234.5 },
            redis: {
              type: "object",
              description: "Rate-limit/cache backend health",
            },
            db: { type: "object", description: "MongoDB connection state" },
            ready: { type: "boolean" },
            version: { type: "string", example: "1.0.0" },
          },
        },
      },
    },
  },
  responses: {
    ValidationError: errorResponse("Request validation failed", {
      success: false,
      message: "Validation failed",
      data: {
        code: "VALIDATION_ERROR",
        details: [{ field: "email", message: "Invalid email" }],
      },
    }),
    Unauthorized: errorResponse("Missing, invalid or expired access token", {
      success: false,
      message: "Not authorized, no token",
      data: { code: "UNAUTHORIZED" },
    }),
    Forbidden: errorResponse(
      "The authenticated account is not allowed to do this",
      {
        success: false,
        message: "Access denied",
        data: { code: "FORBIDDEN" },
      },
    ),
    NotFound: errorResponse("The requested resource does not exist", {
      success: false,
      message: "Route not found",
      data: { code: "NOT_FOUND" },
    }),
    TooManyRequests: errorResponse("Rate limit exceeded", {
      success: false,
      message: "Too many requests",
      data: { code: "RATE_LIMITED" },
    }),
    InternalServerError: errorResponse("Unexpected server error", {
      success: false,
      message: "Internal server error",
      data: { code: "INTERNAL_SERVER_ERROR" },
    }),
  },
};

const buildDocument = async (): Promise<Record<string, unknown>> => {
  await processFile(APP_ENTRY, "", emptyGuards());

  const paths: Record<string, Record<string, unknown>> = {};
  const tags = new Map<string, string>();

  for (const operation of operations) {
    tags.set(operation.tag, TAG_DESCRIPTIONS[operation.tag] ?? "");
    const entry = (paths[operation.path] ??= {});

    if (entry[operation.method]) {
      console.warn(
        `Duplicate ${operation.method.toUpperCase()} ${operation.path} (${path.relative(
          SERVER_ROOT,
          operation.file,
        )}) - keeping the first definition`,
      );
      continue;
    }

    entry[operation.method] = await buildOperation(operation);
  }

  for (const [routePath, methods] of Object.entries(paths)) {
    if (!routePath.startsWith("/") || routePath.includes(":")) {
      throw new Error(`Invalid OpenAPI path: ${routePath}`);
    }
    if (Object.keys(methods).length === 0) {
      throw new Error(`Empty path item: ${routePath}`);
    }
  }

  process.stdout.write(
    `Collected ${operations.length} operations across ${
      Object.keys(paths).length
    } paths\n`,
  );

  return {
    openapi: "3.0.3",
    info: {
      title: "EZ Shop API",
      version: serverPackage.version ?? "1.0.0",
      description: [
        "REST API for the EZ Shop ecommerce platform.",
        "",
        "**Response envelope** - every JSON endpoint returns `{ success, message, data }`, with `pagination` added on list endpoints. Errors keep the same shape with `success: false` and a machine-readable `data.code`.",
        "",
        "**Authentication** - send the JWT access token as `Authorization: Bearer <token>`. Get one from `POST /api/user/login` (customers) or `POST /api/admin/login` (staff). Access tokens last 15 minutes; the refresh cookie rotates them.",
        "",
        "**Rate limits** - the API is rate limited per IP. Responses carry `RateLimit-*` headers; a throttled request gets `429` with `data.code = RATE_LIMITED`.",
      ].join("\n"),
    },
    servers: [
      { url: `http://localhost:${API_PORT}`, description: "Local development" },
      {
        url: "https://ez-shop.onrender.com",
        description: "Production",
      },
    ],
    tags: [...tags.entries()].map(([name, description]) => ({
      name,
      ...(description ? { description } : {}),
    })),
    paths,
    components,
  };
};

const main = async () => {
  const document = await buildDocument();
  const header = [
    "// AUTO-GENERATED by `bun run docs` (src/docs/generate-swagger.ts).",
    "// Do not edit by hand: change the route files or the generator instead.",
    "// oxlint-disable max-lines -- generated OpenAPI document",
    "",
  ].join("\n");
  const body = `export const swaggerDocument: Record<string, unknown> = ${JSON.stringify(
    document,
    null,
    2,
  )};\n`;

  fs.mkdirSync(DOCS_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, header + body, "utf8");
  process.stdout.write(
    `Wrote ${path.relative(SERVER_ROOT, OUTPUT_FILE)} (${
      Object.keys(document.paths as Record<string, unknown>).length
    } paths)\n`,
  );
};

void main();
