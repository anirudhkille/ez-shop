# EZ Shop — MERN Ecommerce Platform

A full-stack ecommerce application with a customer storefront, a staff admin
dashboard, and an Express/MongoDB API. Covers the full purchase lifecycle:
browse → cart → coupon → checkout (COD or Stripe) → order tracking → invoice
download, plus role-gated store management for staff.

**Live storefront:** [ez-shop.onrender.com](https://ez-shop.onrender.com/)

## Features

### Storefront (`client/`)

- Email/password signup with OTP verification, login, and Google OAuth
- Password reset via emailed single-use token
- Product catalogue with categories, search, filters, and infinite scroll
- AI shopping assistant that recommends in-stock products and answers
  shipping, returns, sizing and payment questions
- Product detail with colour/size variants, live stock, related products
- Cart that works signed-out (persisted locally) and signed-in (server-backed)
- Coupons — percentage or fixed, with per-user claim limits
- Checkout for guests and members, paying by cash on delivery or card (Stripe)
- Order tracking, and a receipt page for both guest and member orders
- Wishlist
- Account area — overview, orders, saved items, settings — with a signed-in
  order detail page and one-click invoice (PDF) download
- Newsletter signup

### Admin (`admin/`)

- Revenue/orders/users/products dashboard with charts
- Product, category and coupon CRUD
- Order management with status transitions, plus invoice download
- Customer detail with lifetime value, recent orders, wishlist and addresses
- Newsletter subscriber list
- AI Product Studio that drafts product copy, tags, SEO metadata and image alt
  text for review before saving
- Light and dark themes sharing the storefront's brand palette

### API (`server/`)

- JWT access (15 min) + rotating refresh tokens (7 days), tracked in Mongo with
  a TTL index so expired sessions self-clean
- Role-based authorisation (`User` / `Admin`)
- PDF invoice generation, issued at checkout or on demand, scoped to the owner
- Review endpoints
- Public `POST /api/ai/shopping-assistant` that streams a grounded plain-text
  reply over SSE (`meta`, `token`, `done` events); it reuses the AI settings and
  returns 503 until `AI_API_KEY` is set
- Zod request validation, rate limiting, Helmet, CORS allow-list, compression
  and structured logging
- Interactive OpenAPI reference at `/api/docs` (raw spec at `/api/docs/json`),
  generated from the route files by `bun run docs`

## Tech stack

| Layer | Stack |
| --- | --- |
| **Storefront** | React 19, Vite (rolldown-vite), TypeScript, Tailwind CSS v4, React Router 8, TanStack Query 5, Zustand, React Hook Form, Zod, Axios, Lucide, Sonner |
| **Admin** | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, next-themes, TanStack Table, Recharts, shadcn-style Radix primitives |
| **API** | Node, Express 5, Mongoose 9, Zod, jsonwebtoken, google-auth-library (Google OAuth), Stripe, PDFKit, Cloudflare R2, Resend, express-rate-limit, Helmet, Pino |
| **Database** | MongoDB |
| **Shared styling** | CSS-variable design tokens, Barlow Condensed (display) + Outfit (body) |

## Project structure

```
.
├── client/   Vite + React storefront
├── admin/    Next.js admin dashboard
├── server/   Express + MongoDB API
└── readme/   Screenshots used above
```

### Storefront (`client/src`)

Organised by feature rather than by file type. A feature owns its pages,
components, data layer and types, and exposes a public surface through a barrel.

```
src/
├── app/            router + app shell
│   ├── App.tsx         error boundary, suspense
│   ├── routes.tsx      maps paths to page components — wiring only
│   ├── layout.tsx      header + footer + <Outlet/>
│   ├── header.tsx  footer.tsx  not-found.tsx
├── content/        static pages (terms, privacy, cookies) — no logic
├── features/
│   └── <feature>/
│       ├── pages/       page components for this feature
│       ├── components/  feature-specific components
│       ├── hooks/       react-query hooks
│       ├── api/         raw HTTP calls
│       ├── store/       zustand stores (where a feature needs one)
│       ├── types.ts
│       └── index.ts     the only surface other code may import
└── shared/
    ├── components/      used by 2+ features (ui/, container, head, toaster)
    ├── lib/             axios instance, formatters, helpers
    └── types/           types shared across features
```

Rules this layout keeps:

- **Pages live inside their owning feature.** `pages/` only exists where a route
  belongs to exactly one feature.
- **Barrels are the public surface.** Anything not exported from
  `features/<f>/index.ts` is private to that feature, so refactors stay local.
  `knip` enforces this — an export nothing outside the feature imports is
  reported as unused.
- **`shared/` is for code 2+ features actually use.** Nothing is promoted
  pre-emptively; `shared/hooks/` is absent because every hook today is a feature
  data hook.
- **`routes.tsx` wires paths to page components and holds no logic.**

### API (`server/src`)

Each feature lives in its own module under `src/modules/<feature>/` and
follows the same layering:

```
<feature>/
├── <feature>.model.ts        Mongoose schema
├── <feature>.repository.ts   all database access
├── <feature>.service.ts      business logic
├── <feature>.controller.ts   request/response handling
├── <feature>.routes.ts       routing + middleware
└── <feature>.schema.ts       Zod validation
```

**All database access goes through the repository layer** — services, controllers
and middleware never import a model directly. Keeping this boundary means query
projections, lean reads and indexes are changed in one place.

Beyond the modules, two files make up the entry point: `app.ts` assembles the
Express app (security middleware, routes, 404 and the error handler) and exports
it, and `server.ts` boots it — connecting to MongoDB, starting the listener and
exiting on a failed start.

## Getting started

### Prerequisites

- [Bun](https://bun.sh) 1.4+ — the package manager for all four projects
- Node.js 26+ — the runtime (Bun installs dependencies; Node runs the code)
- A MongoDB instance (local or hosted)

Each project is installed and run independently — the root `package.json`
holds Husky, lint-staged, and the end-to-end test scripts, and each directory
keeps its own `bun.lock`.

### 1. API

```bash
cd server
bun install
# create server/.env and fill in the values below
bun run dev         # tsx watch, http://localhost:7777
```

`server/.env` is validated at boot by a Zod schema, so a missing value fails
fast with a logged reason instead of surfacing later as a runtime error.

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string |
| `ATLAS_SEARCH_INDEX` | Optional Atlas Search index name. Set it to `product_search` after creating `server/atlas/product-search-index.json`; blank uses the MongoDB text-index fallback |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional Upstash Redis for distributed rate limits and the shared category cache; blank uses the in-process fallbacks |
| `PORT` | API port (default `7777`) |
| `NODE_ENV` | `development` \| `production` \| `test` |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Token signing secrets |
| `CLIENT_URL`, `ADMIN_URL` | Frontend origins, allowed by CORS |
| `CORS_ORIGINS` | Extra comma-separated origins, added to `CLIENT_URL` and `ADMIN_URL` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Google OAuth |
| `GOOGLE_ANDROID_CLIENT_ID` | Optional Android OAuth client, accepted as an additional ID-token audience |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Cloudflare R2 image storage |
| `R2_PUBLIC_URL` | Public CDN base for uploaded images |
| `AI_API_KEY` | Optional key for AI Product Studio. Leave blank to disable the endpoint |
| `AI_BASE_URL`, `AI_MODEL` | OpenAI-compatible endpoint and model (defaults: OpenAI, `gpt-4.1-mini`) |
| `AI_VISION_ENABLED`, `AI_TIMEOUT_MS` | Send product images to the model and set the request timeout |
| `AI_RATE_LIMIT_MAX` | AI requests per 15 min per IP (default `20`) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Transactional email |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Card payments |
| `SENTRY_DSN` | Error reporting. Only initialized when `NODE_ENV=production`; omit it and Sentry stays inert |
| `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE` | Overrides for the Sentry environment/release tags |
| `SENTRY_TRACES_SAMPLE_RATE` | Performance sampling, `0`–`1` (default `0`, errors only) |
| `E2E_BYPASS_RATE_LIMIT` | Lets the Playwright suite skip `authLimiter`. Ignored when `NODE_ENV=production` |
| `RATE_LIMIT_MAX` | Requests per 15 min per IP for the global limiter (default `1000`). Raise it to load-test |
| `AUTH_RATE_LIMIT_MAX` | Login attempts per 15 min per IP (default `10`) |
| `DISABLE_RATE_LIMIT` | Skips both limiters. Emits no `RateLimit-*` headers |

### 2. Storefront

```bash
cd client
bun install
```

`client/.env`:

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | API base URL, e.g. `http://localhost:7777/api` |
| `VITE_SENTRY_DSN` | Error reporting. Only initialized in production builds; omit it and Sentry stays inert |
| `VITE_SENTRY_ENVIRONMENT`, `VITE_SENTRY_RELEASE` | Overrides for the Sentry environment/release tags |
| `VITE_SENTRY_TRACES_SAMPLE_RATE` | Performance sampling, `0`–`1` (default `0`, errors only) |

```bash
bun run dev
```

### 3. Admin dashboard

```bash
cd admin
bun install
cp .env.example .env
```

`admin/.env`:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SERVER_URL` | API base URL |

```bash
bun run dev
```

Admin routes are gated by `authorize(["Admin"])`, so a `User` token receives a
403 rather than being redirected — an expired token and an unauthorised one are
deliberately treated as different failures.

## Scripts

| Workspace | Command | Does |
| --- | --- | --- |
| `server` | `bun run dev` | Watch mode via `tsx` |
| | `bun run docs` | Regenerate the OpenAPI document from the route files |
| | `bun run build` | Compile with `tsc` + rewrite path aliases |
| | `bun start` | Run the compiled build |
| | `bun run test` | Unit tests (`node:test`, no DB required) |
| | `bun run lint` / `bun run format` | oxlint / Prettier |
| `client` | `bun run dev` | Vite dev server |
| | `bun run build` | Type-check then build |
| | `bun run lint` / `bun run format` | oxlint / Prettier |
| | `bunx knip` | Unused files, dependencies and exports |
| `admin` | `bun run dev` | Next.js dev server (Turbopack) |
| | `bun run build` / `bun run start` | Production build and serve |
| | `bun run lint` | oxlint |
| `e2e` | `bun run e2e` (repo root) | Playwright suite — storefront, admin and API |
| | `bun run e2e:headed` / `bun run e2e:ui` | Same suite, visible browser / UI mode |

## Testing

Two layers, run independently:

**Unit tests** — `server/` uses `node:test` and needs no database:

```bash
cd server && bun run test
```

**End-to-end tests** — `e2e/` uses Playwright against a running local stack
(MongoDB from `server/.env`, API on `:7777`, storefront on `:5173`, admin on `:3000`):

```bash
bun install --cwd e2e && bun run --cwd e2e install:browsers
bun run e2e
```

Playwright starts the three dev servers itself when they are not already
running. Test accounts are seeded straight into MongoDB (the email-OTP signup
flow cannot complete unattended) and deleted afterwards. See
[`e2e/README.md`](e2e/README.md) for details.

## API conventions

Every JSON endpoint responds with the same envelope, so clients can handle
success and failure uniformly:

```jsonc
{
  "success": true,
  "message": "My orders fetched successfully",
  "data": [ /* payload */ ],
  "pagination": { "total": 42, "page": 1, "limit": 10, "totalPages": 5 }
}
```

`pagination` is only present on list endpoints. Failures use the same shape with
`success: false` and a matching HTTP status:

```jsonc
{
  "success": false,
  "message": "Invalid or expired reset token",
  "data": { "code": "API_ERROR" }
}
```

`data.code` is `API_ERROR` for handled `AppError`s, `INTERNAL_SERVER_ERROR` for
5xx, and a more specific value where a middleware sets one — `FORBIDDEN` from
`authorize`, `NOT_FOUND` for unmatched routes, `RATE_LIMITED` when throttled.
Unexpected errors are logged and reported as a generic 500 so internals are not
leaked to the client.

Collection endpoints accept `?page` and `?limit` (max 100).

## Deployment

`render.yaml` builds and serves the `server/` workspace as a Node web service
(health check on `/api/health`). The storefront and admin dashboard are deployed
separately as static/Node apps and point at the API via their public base URL
variables.

## Author

Built by [Anirudh Kille](https://github.com/anirudhkille).
