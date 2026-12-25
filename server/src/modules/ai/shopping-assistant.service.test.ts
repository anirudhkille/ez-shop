import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createProviderStreamParser,
  mapAssistantProducts,
  parseShoppingIntent,
  retrieveAssistantProducts,
  streamAssistantReply,
  type AssistantProductDoc,
  type AssistantProductRepository,
  type AssistantSearchHit,
} from "./services/shopping-assistant.service.js";

const config = {
  apiKey: "test-key",
  baseUrl: "https://ai.example.com/v1",
  model: "test-model",
  visionEnabled: false,
  timeoutMs: 5_000,
};

type SearchParams = Parameters<
  AssistantProductRepository["findFilteredSearch"]
>[0];

describe("shopping assistant intent parsing", () => {
  it("parses plain JSON from the provider", () => {
    const intent = parseShoppingIntent(
      JSON.stringify({
        searchTerms: ["running shoes", "trail"],
        gender: "men",
        minPrice: 1_000,
        maxPrice: 4_000,
      }),
      "I need trail running shoes",
    );

    assert.deepEqual(intent, {
      searchTerms: ["running shoes", "trail"],
      gender: "men",
      minPrice: 1_000,
      maxPrice: 4_000,
    });
  });

  it("strips fenced JSON", () => {
    const intent = parseShoppingIntent(
      `Here is the intent:\n\`\`\`json\n${JSON.stringify({
        searchTerms: ["leather wallet"],
        maxPrice: 2_500,
      })}\n\`\`\``,
      "leather wallet under 2500",
    );

    assert.deepEqual(intent, {
      searchTerms: ["leather wallet"],
      maxPrice: 2_500,
    });
  });

  it("falls back to the shopper's words when the response is invalid", () => {
    assert.deepEqual(
      parseShoppingIntent("not json at all", "  a warm winter jacket  "),
      { searchTerms: ["a warm winter jacket"] },
    );
    assert.deepEqual(
      parseShoppingIntent(
        JSON.stringify({ minPrice: 500, maxPrice: 100 }),
        "x",
      ),
      { searchTerms: ["x"] },
    );
  });
});

describe("shopping assistant product mapping", () => {
  const hits: AssistantSearchHit[] = [
    { _id: "p1", category: { name: "Shoes" } },
    { _id: "p2", category: { name: "Apparel" } },
  ];

  const docs: AssistantProductDoc[] = [
    {
      _id: "p2",
      name: "Trail Tee",
      slug: "trail-tee",
      image: "/tee.jpg",
      price: 900,
      rating: 4.2,
      reviewsCount: 12,
      variants: [{ color: "Blue", sizes: [{ size: "S", stock: 4 }] }],
    },
    {
      _id: "p1",
      name: "Trail Runner",
      slug: "trail-runner",
      description: "A lightweight running shoe.",
      image: "/runner.jpg",
      imageAlt: "A trail running shoe",
      price: 4_200,
      discountPrice: 3_500,
      rating: 4.8,
      reviewsCount: 42,
      tag: "Best Seller",
      stock: 10,
      variants: [
        {
          color: "Black",
          colorCode: "#111",
          sizes: [
            { size: "M", stock: 2 },
            { size: "L", stock: 0 },
          ],
        },
        {
          color: "Black",
          colorCode: "#111",
          sizes: [
            { size: "M", stock: 1 },
            { size: "XL", stock: 3 },
          ],
        },
        {
          color: "",
          colorCode: "#fff",
          sizes: [{ size: "XL", stock: 0 }],
        },
      ],
    },
  ];

  it("preserves search order and merges category, colors, and sizes", () => {
    const products = mapAssistantProducts(hits, docs);

    assert.deepEqual(
      products.map((product) => product._id),
      ["p1", "p2"],
    );

    assert.equal(products[0].category, "Shoes");
    assert.equal(products[0].discountPrice, 3_500);
    assert.equal(products[0].imageAlt, "A trail running shoe");
    assert.deepEqual(products[0].colors, ["Black", "#fff"]);
    assert.deepEqual(products[0].sizes, ["M", "XL"]);

    assert.equal(products[1].category, "Apparel");
    assert.deepEqual(products[1].colors, ["Blue"]);
    assert.deepEqual(products[1].sizes, ["S"]);
  });
});

describe("shopping assistant provider stream parser", () => {
  it("reassembles data frames split across chunk boundaries", () => {
    const payload = [
      'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":" world"}}]}\r\n\r\n',
      "data: [DONE]\n\n",
    ].join("");
    const parser = createProviderStreamParser();
    const tokens = [
      parser.push(payload.slice(0, 5)),
      parser.push(payload.slice(5, 23)),
      parser.push(payload.slice(23, 61)),
      parser.push(payload.slice(61, 97)),
      parser.push(payload.slice(97)),
    ].flat();

    tokens.push(...parser.flush());

    assert.deepEqual(tokens, ["Hello", " world"]);
  });

  it("reads message content when a provider ignores stream", () => {
    const parser = createProviderStreamParser();
    const rawBody = JSON.stringify({
      choices: [{ message: { content: "Hi" } }],
    });

    assert.deepEqual(parser.push(rawBody), []);
    assert.deepEqual(parser.push(""), []);
    assert.deepEqual(parser.flush(), ["Hi"]);
  });
});

describe("shopping assistant streaming", () => {
  const sse = [
    'data: {"choices":[{"delta":{"content":"Try"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":" these"}}]}\n\n',
    "data: [DONE]\n\n",
  ].join("");

  it("accumulates token text and streams it to the caller", async () => {
    const tokens: string[] = [];
    let requestBody: Record<string, unknown> = {};

    const text = await streamAssistantReply({
      messages: [{ role: "user", content: "I need shoes" }],
      products: [],
      onToken: (token) => tokens.push(token),
      config,
      fetchImpl: ((_input: unknown, init?: RequestInit) => {
        requestBody = JSON.parse(String(init?.body));

        return Promise.resolve(
          new Response(sse, {
            status: 200,
            headers: { "Content-Type": "text/event-stream" },
          }),
        );
      }) as typeof fetch,
    });

    assert.equal(text, "Try these");
    assert.deepEqual(tokens, ["Try", " these"]);
    assert.equal(requestBody.stream, true);
    assert.equal(requestBody.temperature, 0.5);
  });

  it("throws a 503 when the AI key is missing", async () => {
    await assert.rejects(
      () =>
        streamAssistantReply({
          messages: [{ role: "user", content: "I need shoes" }],
          products: [],
          onToken: () => {},
          config: { ...config, apiKey: "" },
          fetchImpl: (() =>
            Promise.reject(
              new Error("fetch should not be called"),
            )) as typeof fetch,
        }),
      (error: { statusCode?: number }) => error.statusCode === 503,
    );
  });

  it("maps a provider 429 to a 503", async () => {
    await assert.rejects(
      () =>
        streamAssistantReply({
          messages: [{ role: "user", content: "I need shoes" }],
          products: [],
          onToken: () => {},
          config,
          fetchImpl: (() =>
            Promise.resolve(
              new Response("rate limited", { status: 429 }),
            )) as typeof fetch,
        }),
      (error: { statusCode?: number }) => error.statusCode === 503,
    );
  });

  it("explains an invalid provider API key", async () => {
    await assert.rejects(
      () =>
        streamAssistantReply({
          messages: [{ role: "user", content: "I need shoes" }],
          products: [],
          onToken: () => {},
          config,
          fetchImpl: (() =>
            Promise.resolve(
              new Response(
                JSON.stringify({
                  error: { message: "Please pass a valid API key" },
                }),
                { status: 400 },
              ),
            )) as typeof fetch,
        }),
      (error: { statusCode?: number; message?: string }) => {
        assert.equal(error.statusCode, 502);
        assert.match(error.message ?? "", /AI_API_KEY/);

        return true;
      },
    );
  });

  it("explains a missing provider model", async () => {
    await assert.rejects(
      () =>
        streamAssistantReply({
          messages: [{ role: "user", content: "I need shoes" }],
          products: [],
          onToken: () => {},
          config,
          fetchImpl: (() =>
            Promise.resolve(
              new Response(
                JSON.stringify({
                  error: { message: "model is not specified" },
                }),
                { status: 400 },
              ),
            )) as typeof fetch,
        }),
      (error: { statusCode?: number; message?: string }) => {
        assert.equal(error.statusCode, 502);
        assert.match(error.message ?? "", /AI_MODEL/);

        return true;
      },
    );
  });
});

describe("shopping assistant retrieval", () => {
  const docs: AssistantProductDoc[] = [
    {
      _id: "p1",
      name: "Trail Runner",
      slug: "trail-runner",
      description: "A lightweight running shoe for daily training.",
      price: 4_200,
      discountPrice: 3_500,
      rating: 4.8,
      reviewsCount: 42,
      stock: 8,
      variants: [
        {
          color: "Black",
          sizes: [
            { size: "M", stock: 2 },
            { size: "L", stock: 0 },
          ],
        },
      ],
    },
  ];

  it("retries with the latest user text when the intent search is empty", async () => {
    const searches: SearchParams[] = [];
    const repository: AssistantProductRepository = {
      findFilteredSearch: (params) => {
        searches.push(params);

        if (searches.length === 1) {
          return Promise.resolve({ items: [], total: 0 });
        }

        return Promise.resolve({
          items: [{ _id: "p1", category: { name: "Shoes" } }],
          total: 1,
        });
      },
      findFiltered: () => {
        throw new Error("findFiltered should not be called");
      },
      findByIds: (ids) => {
        assert.deepEqual(ids, ["p1"]);

        return Promise.resolve(docs);
      },
    };

    const result = await retrieveAssistantProducts(
      { searchTerms: ["trail shoes"] },
      "something for trail running",
      { repository },
    );

    assert.equal(searches.length, 2);
    assert.equal(searches[0].search, "trail shoes");
    assert.equal(searches[1].search, "something for trail running");
    assert.deepEqual(
      result.products.map((product) => product._id),
      ["p1"],
    );
    assert.equal(result.products[0].category, "Shoes");
    assert.equal(result.productContext[0].url, "/trail-runner/p1");
    assert.deepEqual(result.productContext[0].sizes, [
      { size: "M", stock: 2 },
      { size: "L", stock: 0 },
    ]);
  });

  it("uses the filtered listing when there are no search terms", async () => {
    let captured: {
      filter: Record<string, unknown>;
      sortOption: Record<string, 1 | -1>;
      skip: number;
      limit: number;
    } | null = null;

    const repository: AssistantProductRepository = {
      findFilteredSearch: () => {
        throw new Error("findFilteredSearch should not be called");
      },
      findFiltered: (filter, sortOption, skip, limit) => {
        captured = { filter, sortOption, skip, limit };

        return Promise.resolve([{ _id: "p1" }]);
      },
      findByIds: () => Promise.resolve(docs),
    };

    const result = await retrieveAssistantProducts(
      { searchTerms: [] },
      "anything",
      { repository },
    );

    assert.deepEqual(captured, {
      filter: { publish: true },
      sortOption: { rating: -1, _id: 1 },
      skip: 0,
      limit: 6,
    });
    assert.deepEqual(
      result.products.map((product) => product._id),
      ["p1"],
    );
  });

  it("builds the gender and price filter shape", async () => {
    let filter: Record<string, unknown> = {};

    const repository: AssistantProductRepository = {
      findFilteredSearch: () => {
        throw new Error("findFilteredSearch should not be called");
      },
      findFiltered: (nextFilter) => {
        filter = nextFilter;

        return Promise.resolve([]);
      },
      findByIds: () => Promise.resolve([]),
    };

    await retrieveAssistantProducts(
      { searchTerms: [], gender: "women", maxPrice: 3_000 },
      "women's jackets under 3000",
      { repository },
    );

    assert.deepEqual(filter, {
      publish: true,
      gender: "women",
      $and: [
        {
          $or: [
            { discountPrice: { $gte: 0, $lte: 3_000 } },
            { price: { $gte: 0, $lte: 3_000 } },
          ],
        },
      ],
    });

    await retrieveAssistantProducts(
      { searchTerms: [], minPrice: 1_000 },
      "at least 1000",
      { repository },
    );

    assert.deepEqual(filter, {
      publish: true,
      $and: [
        {
          $or: [{ discountPrice: { $gte: 1_000 } }, { price: { $gte: 1_000 } }],
        },
      ],
    });
  });
});
