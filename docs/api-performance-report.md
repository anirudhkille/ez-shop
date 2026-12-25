# API Performance Report

Date: 2026-12-26  
Branch: `feat/api-swagger-docs`  
Backend: `server/` (Express + Mongoose + MongoDB Atlas)  
Load tool: k6 (`k6/tests/load.test.js`)

## Test setup

- Base URL: `http://localhost:7777`
- Scenarios:
  - Browse: 10 VUs for 40s
  - Shopper: 5 VUs for 40s (shared customer account)
  - Admin: 2 VUs for 40s
- Orders disabled (`ENABLE_ORDERS=false`)
- Database: MongoDB Atlas (`ez-shop`)
- Total HTTP requests: 1,086
- Total checks: 1,083 (93.35% passed)
- Result: thresholds failed because of 72 `500` responses from `POST /wishlist/toggle`

Overall latency:

| Metric | Value |
|---|---:|
| Average | 243.9 ms |
| Median | 210.6 ms |
| p90 | 348.0 ms |
| p95 | 479.0 ms |
| p99 | 656.9 ms |
| Max | 2,325.0 ms |

The Atlas round trip alone is roughly 180-250 ms. Endpoints that make several sequential DB calls compound that latency.

## Slowest endpoints (by p95)

| Endpoint | Requests | Avg (ms) | p95 (ms) | p99 (ms) | Max (ms) | Statuses |
|---|---:|---:|---:|---:|---:|---|
| `POST /cart` | 36 | 568.2 | 904.9 | 2,325.0 | 2,325.0 | 200 x36 |
| `GET /product/filter` | 28 | 256.6 | 682.1 | 775.6 | 775.6 | 200 x28 |
| `DELETE /cart/:cartItemId` | 36 | 348.6 | 608.9 | 621.2 | 621.2 | 200 x33, 404 x3 |
| `PUT /cart` | 36 | 458.2 | 569.8 | 773.0 | 773.0 | 200 x34, 404 x2 |
| `GET /product` | 64 | 309.4 | 445.2 | 1,108.9 | 1,108.9 | 200 x64 |
| `GET /cart` | 36 | 290.0 | 353.2 | 447.2 | 447.2 | 200 x36 |
| `GET /order` | 51 | 295.7 | 321.2 | 1,571.5 | 1,571.5 | 200 x51 |
| `GET /product/featured` | 63 | 235.6 | 318.5 | 1,335.4 | 1,335.4 | 200 x63 |
| `GET /product/:slug/:id` | 63 | 220.3 | 243.5 | 625.4 | 625.4 | 200 x63 |
| `GET /user` | 51 | 226.5 | 285.4 | 646.9 | 646.9 | 200 x51 |

Other endpoints were generally below 300 ms p95 (`GET /category` 144.4 ms, `GET /review/:productId` 179.1 ms, admin reads 280-320 ms).

## Critical finding: wishlist toggle returns 500

`POST /wishlist/toggle` failed on every request:

```
MongooseError: Cannot pass an array to query updates unless the `updatePipeline` option is set.
    at toggle (src/modules/wishlist/wishlist.repository.ts:46)
```

Root cause: `Wishlist.findOneAndUpdate({ user }, pipeline, { upsert, new })` passes an aggregation pipeline array, but Mongoose 9 requires `updatePipeline: true` for that form. This is a correctness bug, not just a performance issue.

## Likely root causes for slow APIs

1. Atlas round-trip cost
   - Every DB call costs ~180-250 ms.
   - `addToCart` makes multiple sequential calls: product lookup, cart get/create, atomic line update, then a populated cart re-fetch.
   - `updateQuantity` fetches a populated cart before and after the update.
   - `removeFromCart` fetches, updates, then fetches again.

2. Product listing/filter cost
   - `GET /product` runs `find` and `countDocuments` in parallel, then populates `category`.
   - `GET /product/filter` runs filtered `find` + `countDocuments`, with `$or` price filtering and sort that may not perfectly match a single compound index.
   - Combined filters (gender + category + price + sort) can force index scans or in-memory sorts.

3. Tail-latency spikes
   - Several fast endpoints have p99 spikes (e.g. `GET /product` 1,108.9 ms, `GET /order` 1,571.5 ms, `GET /category` 1,652.9 ms). These are likely Atlas cold queries, index warm-up, or connection-pool pressure rather than consistent slow queries.

4. Missing cache coverage
   - Category list is cached with Redis.
   - Featured products, best sellers, and product listings are not cached, despite being high-traffic read paths.

## Recommended improvements

### P0 - correctness

- Fix wishlist toggle by adding `updatePipeline: true` to `findOneAndUpdate` options in `src/modules/wishlist/wishlist.repository.ts`.

### P1 - reduce DB round trips in cart flow

- `POST /cart`: avoid the final populated re-fetch; return the already-updated cart or fetch only needed fields.
- `PUT /cart`: avoid fetching the full populated cart twice; update first, then fetch once.
- `DELETE /cart/:id`: avoid the extra `findOne` before/after when the update result is enough.
- Use `.lean()` for cart reads where Mongoose documents are not needed.

### P1 - query/index tuning

- Run `explain("executionStats")` for:
  - `GET /product`
  - `GET /product/filter` with `gender`, `price`, and `sort`
  - `GET /order`
  - `GET /user`
- Add compound indexes matching the most common filter + sort combinations.
- Review whether the price `$or` (`discountPrice` vs `price`) can be normalized to a single effective-price field and indexed.

### P2 - caching

- Cache `GET /product/featured`, `GET /product/best-sellers`, and the first page of `GET /product` for a short TTL.
- Reuse the existing `shared-cache` + Redis pattern used by categories.
- Ensure cache invalidation on product create/update/delete/publish.

### P2 - observability

- Add per-endpoint k6 thresholds or APM traces for the cart and product filter endpoints.
- Log slow queries above a threshold (e.g. 500 ms) with query shape and duration.
- Add DB-level metrics (query count, duration, pool usage) to `/api/health` or metrics endpoint.

### P3 - environment

- Use a local MongoDB instance for development/load testing to remove Atlas RTT from baseline measurements.
- Keep production load tests pointed at staging with production-like data.

## Suggested priority order

1. Fix wishlist toggle `500`.
2. Optimize cart mutation round trips.
3. Tune product filter indexes.
4. Add short-TTL caching for featured/best-seller/product-list reads.
5. Add slow-query and endpoint-level observability.
EOF