import test from "node:test";
import assert from "node:assert/strict";

import {
  addMarketMetadata,
  backfillProductCrawledAt,
  createMarketStatus,
  extractProductKeywords,
  mergeProductsByUrl,
  mergeCrawlProducts,
  resolveCrawlProducts,
  summarizeKeywordErrors,
} from "../src/market-output.js";

test("can replace retained products for markets whose listings expire", () => {
  const existing = [{ name: "Ended auction", url: "https://example.com/ended" }];
  const current = [{ name: "Active auction", url: "https://example.com/active" }];

  assert.deepEqual(mergeCrawlProducts(existing, current, { retainExisting: false }), current);
  assert.deepEqual(mergeCrawlProducts(existing, current), [...existing, ...current]);
});

test("distinguishes a successful empty crawl from a total crawl failure", () => {
  const existing = [{ name: "Stale auction", url: "https://example.com/stale" }];

  assert.deepEqual(
    resolveCrawlProducts(existing, [], { retainExisting: false, successfulCrawls: 1 }),
    { products: [], shouldWrite: true },
  );
  assert.deepEqual(
    resolveCrawlProducts(existing, [], { retainExisting: false, successfulCrawls: 0 }),
    { products: existing, shouldWrite: false },
  );
});

test("adds native market metadata to products", () => {
  assert.deepEqual(
    addMarketMetadata(
      [{ name: "Realforce", price: 100 }],
      {
        id: "mercari",
        name: "Mercari",
        region: "japan",
        regionName: "Nhật Bản",
        regionFlag: "🇯🇵",
        currency: "JPY",
      },
      "realforce",
    ),
    [
      {
        market: "mercari",
        marketName: "Mercari",
        region: "japan",
        regionName: "Nhật Bản",
        regionFlag: "🇯🇵",
        currency: "JPY",
        keywords: ["realforce"],
        name: "Realforce",
        price: 100,
      },
    ],
  );
});

test("adds crawl timestamp metadata to new products", () => {
  assert.deepEqual(
    addMarketMetadata(
      [{ name: "Realforce", price: 100 }],
      { id: "joongna", name: "Joongna", currency: "KRW" },
      "realforce",
      "2026-06-18T12:00:00.000Z",
    ),
    [
      {
        market: "joongna",
        marketName: "Joongna",
        region: "",
        regionName: "",
        regionFlag: "",
        currency: "KRW",
        keywords: ["realforce"],
        crawledAt: "2026-06-18T12:00:00.000Z",
        name: "Realforce",
        price: 100,
      },
    ],
  );
});

test("backfills crawl timestamp only for legacy products missing it", () => {
  assert.deepEqual(
    backfillProductCrawledAt(
      [
        { name: "legacy", url: "https://example.com/1" },
        {
          name: "already stamped",
          url: "https://example.com/2",
          crawledAt: "2026-06-01T00:00:00.000Z",
        },
      ],
      "2026-06-18T12:00:00.000Z",
    ),
    [
      { name: "legacy", url: "https://example.com/1", crawledAt: "2026-06-18T12:00:00.000Z" },
      {
        name: "already stamped",
        url: "https://example.com/2",
        crawledAt: "2026-06-01T00:00:00.000Z",
      },
    ],
  );
});

test("creates skipped market status with an error", () => {
  assert.deepEqual(
    createMarketStatus({ id: "mercari", name: "Mercari", currency: "JPY" }, [], "Blocked"),
    {
      id: "mercari",
      name: "Mercari",
      region: "",
      regionName: "",
      regionFlag: "",
      currency: "JPY",
      status: "skipped",
      count: 0,
      error: "Blocked",
      dataFile: "data/mercari.json",
      crawl: {},
    },
  );
});

test("adds crawl metadata to market status", () => {
  const crawl = { keyword: "realforce", sort: "newest", limit: 20 };
  const status = createMarketStatus(
    {
      id: "joongna",
      name: "Joongna",
      region: "korea",
      regionName: "Hàn Quốc",
      regionFlag: "🇰🇷",
      currency: "KRW",
    },
    [],
    "",
    crawl,
  );
  assert.deepEqual(status.crawl, crawl);
  assert.equal(status.region, "korea");
});

test("marks a partial keyword crawl successful while retaining its warning", () => {
  const status = createMarketStatus(
    { id: "yahoo-auctions", name: "Yahoo! Auctions", currency: "JPY" },
    [{ name: "Active auction" }],
    "second keyword: HTTP 503",
    { keywords: ["realforce", "hhkb"] },
    { succeeded: true },
  );

  assert.equal(status.status, "success");
  assert.equal(status.error, "second keyword: HTTP 503");
});

test("merges products from previous and current keyword crawls", () => {
  assert.deepEqual(
    mergeProductsByUrl([
      {
        name: "Realforce",
        url: "https://web.joongna.com/product/1",
        images: ["old.jpg"],
        keywords: ["realforce"],
        crawledAt: "2026-06-01T00:00:00.000Z",
      },
      {
        name: "Realforce 101",
        url: "https://web.joongna.com/product/2",
        images: ["new.jpg"],
        keywords: ["realforce 101"],
        crawledAt: "2026-06-18T00:00:00.000Z",
      },
      {
        name: "Realforce renamed",
        url: "https://web.joongna.com/product/1",
        images: ["fresh.jpg"],
        keywords: ["realforce 101"],
        crawledAt: "2026-06-18T00:00:00.000Z",
      },
    ]),
    [
      {
        name: "Realforce renamed",
        url: "https://web.joongna.com/product/1",
        images: ["fresh.jpg"],
        keywords: ["realforce", "realforce 101"],
        crawledAt: "2026-06-18T00:00:00.000Z",
      },
      {
        name: "Realforce 101",
        url: "https://web.joongna.com/product/2",
        images: ["new.jpg"],
        keywords: ["realforce 101"],
        crawledAt: "2026-06-18T00:00:00.000Z",
      },
    ],
  );
});

test("preserves an existing thumbnail when a refreshed product has an empty thumbnail", () => {
  assert.deepEqual(
    mergeProductsByUrl([
      {
        name: "REALFORCE",
        url: "https://jp.mercari.com/item/m1",
        image: "https://example.com/existing.jpg",
      },
      {
        name: "REALFORCE refreshed",
        url: "https://jp.mercari.com/item/m1",
        image: "",
      },
    ]),
    [
      {
        name: "REALFORCE refreshed",
        url: "https://jp.mercari.com/item/m1",
        image: "https://example.com/existing.jpg",
        keywords: [],
        images: undefined,
        crawledAt: undefined,
      },
    ],
  );
});

test("extracts unique product keywords for crawl metadata", () => {
  assert.deepEqual(
    [
      ...new Set([
        "realforce 101",
        ...extractProductKeywords([
          { keywords: ["realforce"] },
          { keywords: ["realforce", "realforce 101"] },
        ]),
      ]),
    ],
    ["realforce 101", "realforce"],
  );
});

test("preserves keyword errors when retained products exist", () => {
  const error = summarizeKeywordErrors(["三亩S80: no valid Mercari products"]);
  const status = createMarketStatus(
    { id: "mercari", name: "Mercari", currency: "JPY" },
    [{ name: "Existing product" }],
    error,
  );

  assert.equal(status.status, "skipped");
  assert.match(status.error, /三亩S80/);
});

test("merges keywords that differ only by case", () => {
  const products = mergeCrawlProducts(
    [
      { url: "https://example.com/1", keywords: ["KN35BT", "kn35bt"] },
      { url: "https://example.com/2", keywords: ["KN35BT"] },
    ],
    [{ url: "https://example.com/2", keywords: ["kn35bt"] }],
  );
  assert.deepEqual(
    products.map((product) => product.keywords),
    [["kn35bt"], ["kn35bt"]],
  );
  assert.deepEqual(extractProductKeywords(products), ["kn35bt"]);
});
