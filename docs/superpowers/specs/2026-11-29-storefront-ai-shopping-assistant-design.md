# Storefront AI Shopping Assistant — Design

Date: 2026-11-29
Status: Approved for implementation

## Goal

Add a public, catalog-grounded AI shopping assistant to the storefront. Shoppers
can ask natural-language product questions, get recommendations with product
cards, compare items, check colours/sizes/stock, and ask about shipping, returns
and payments. The assistant is read-only: it cannot mutate the cart, apply
coupons, or place orders.

The existing AI module is admin-only (`POST /api/ai/product-studio`). This
feature reuses the same OpenAI-compatible provider configuration
(`AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_TIMEOUT_MS`,
`AI_RATE_LIMIT_MAX`) and adds a storefront endpoint and widget.

## Decisions

- **Grounding:** two-pass retrieval. A small non-streaming call extracts search
  intent, the existing product repository retrieves candidates, then a second
  call streams the answer with those candidates injected. This is deterministic
  and testable, unlike streaming tool-call parsing, and avoids prompt-stuffing
  the whole catalog.
- **Delivery:** Server-Sent Events. Replies stream token by token; product cards
  are sent in a `meta` event before the text.
- **Access:** public (guests and signed-in shoppers). No auth, no user data sent
  to the model. Abuse is bounded by the existing `aiLimiter`.
- **Persistence:** none. Conversation history lives in browser memory and the
  last 8 turns are sent with each request.
- **Mutations:** none. The assistant is read-only.

## Server

### Endpoint

`POST /api/ai/shopping-assistant`

- Public, `aiLimiter`, Zod-validated.
- Request body:

```jsonc
{
  "messages": [
    { "role": "user", "content": "..." },
    { "role": "assistant", "content": "..." }
  ]
}
```

- 1–10 messages, each 1–1000 characters, last message must be `user`.

### Flow

1. **Intent** — non-streaming call (`temperature 0.2`, ~300 tokens,
   `response_format: json_object` with a 400 fallback). Returns
   `{ searchTerms, gender?, minPrice?, maxPrice? }`. Invalid output falls back
   to searching the raw latest user message.
2. **Retrieval** — published products only, max 6. Uses
   `productRepository.findFilteredSearch` when terms exist, otherwise
   `findFiltered`; retries once with the raw message when the first search is
   empty. Price semantics match the storefront filter (`discountPrice` or
   `price`). Full documents are fetched for variants, then mapped to lean cards
   plus prompt context (description, price, category, rating, stock, colours,
   sizes with stock).
3. **Answer** — streamed call (`temperature 0.5`, ~600 tokens). The system
   prompt contains the retrieved products and the real store policies (30-day
   returns; standard 3–5 days, free over ₹1,500; express 1–2 days; COD/card;
   `/shipping-info`, `/returns`, `/track-order`). It forbids inventing products,
   prices, stock, discounts or reviews, asks for at most four named
   recommendations, plain text, and under ~120 words unless asked.

### SSE contract

Each frame is one event plus one single-line JSON payload:

```
event: meta
data: {"products":[...]}

event: token
data: {"text":"chunk"}

event: done
data: {"text":"full reply"}

event: error
data: {"message":"...","code":"..."}
```

Response headers: `text/event-stream; charset=utf-8`,
`Cache-Control: no-cache, no-transform`, `Connection: keep-alive`,
`X-Accel-Buffering: no`.

- Missing `AI_API_KEY` returns the normal JSON envelope with status 503 before
  the stream starts.
- Rate limiting returns the standard JSON envelope (429).
- Provider failures after headers use the `error` event (502/504/503 mapped).
- The upstream fetch is aborted when the client disconnects.

### Files

- `server/src/modules/ai/ai.config.ts` — shared `AiConfig` / `getAiConfig`.
- `server/src/modules/ai/ai.schema.ts` — assistant input and intent schemas.
- `server/src/modules/ai/shopping-assistant.service.ts` — intent, retrieval,
  prompt, provider SSE parsing, error mapping.
- `server/src/modules/ai/ai.controller.ts` — SSE `postShoppingAssistant`.
- `server/src/modules/ai/ai.routes.ts` — public route.
- `server/src/modules/ai/shopping-assistant.service.test.ts` — pure unit tests
  with injected repository/fetch dependencies.

## Storefront

### Placement

`client/src/features/assistant/`, mounted once in `app/layout.tsx` so the
launcher appears on every storefront page.

### UI

- Floating launcher bottom-right; hidden while the panel is open.
- Desktop panel: 380 px wide, up to 600 px tall, bottom-right, rounded card.
- Mobile: full-screen sheet.
- Header with title, subtitle, clear-chat and close.
- Empty state with suggested prompts (budget shoes, wedding outfit, size 9,
  return policy).
- Transcript with `aria-live="polite"`, auto-scroll, plain-text bubbles
  (`whitespace-pre-wrap`), and product cards under assistant replies.
- Composer with Enter to send, Shift+Enter for a newline, 1000-character limit,
  Send button, Stop button while streaming.
- Accessible dialog semantics, Esc to close, focus the composer on open and
  return focus to the launcher on close.
- Existing design tokens only; no new dependencies.

### Data flow

`streamShoppingAssistant` uses `fetch` + `ReadableStream` + `TextDecoder`
(`EventSource` cannot POST), parses frames tolerating split chunks and `\r\n`,
and dispatches `meta` / `token` / `done` / `error`. The `use-assistant-chat`
hook owns message state, appends tokens to the assistant placeholder, attaches
product cards from `meta`, and handles abort on stop/close/unmount without
showing an error bubble. Non-OK responses are read as the app's JSON envelope
and shown as a friendly error bubble.

### Files

- `client/src/features/assistant/types.ts`
- `client/src/features/assistant/api/assistant.ts`
- `client/src/features/assistant/hooks/use-assistant-chat.ts`
- `client/src/features/assistant/components/assistant-launcher.tsx`
- `client/src/features/assistant/components/assistant-panel.tsx`
- `client/src/features/assistant/components/assistant-message.tsx`
- `client/src/features/assistant/components/assistant-product-card.tsx`
- `client/src/features/assistant/components/shopping-assistant.tsx`
- `client/src/features/assistant/index.ts` (exports only `ShoppingAssistant`)
- `client/src/app/layout.tsx` (mount)

## Security and failure handling

- Read-only, no tools exposed, no auth tokens or personal data in prompts.
- Product data and user messages are treated as data; the prompt ignores
  attempts to change its rules.
- No message contents in logs.
- Empty retrieval → the model says it found no match and suggests `/products`;
  no fabricated items.
- Unconfigured key → friendly unavailable message.
- Abort/stop → no stray error bubble; upstream fetch is cancelled.
- Long conversations → last 8 turns sent, server caps at 10.
- Prompt-injection risk is low because there are no side effects; the answer is
  still user-visible text only.

## Testing

- Server unit tests cover intent parsing/fallback, product mapping and ordering,
  SSE chunk-boundary parsing, missing key, provider errors, and retrieval
  filter/fallback paths.
- Server checks: `bun run test`, `bun run typecheck`, `bun run lint`.
- Client checks: `bun run typecheck`, `bun run lint`, `bunx knip`.
- Manual: ask a catalog question, confirm streaming, cards, product links,
  stop/close, empty results, and the unconfigured/rate-limited messages.
