import test from "node:test";
import assert from "node:assert/strict";

import {
  buildBunjangSearchUrl,
  buildGuheyoSearchUrl,
  buildJoongnaSearchUrl,
  buildMercariSearchUrl,
  buildYahooAuctionsSearchUrl,
  findMercariNextUrl,
  withBunjangKoreaSite,
} from "../src/markets/page-navigation.js";

test("builds sorted and paginated Yahoo Auctions search URLs", () => {
  assert.equal(
    buildYahooAuctionsSearchUrl("realforce", "newest", 1),
    "https://auctions.yahoo.co.jp/search/search?p=realforce&s1=new&o1=d",
  );
  assert.equal(
    buildYahooAuctionsSearchUrl("real force", "price-asc", 2),
    "https://auctions.yahoo.co.jp/search/search?p=real+force&s1=cbids&o1=a&b=51",
  );
});

test("builds numbered Joongna search URLs with sort direction", () => {
  assert.equal(
    buildJoongnaSearchUrl("realforce", "price-desc", 2),
    "https://web.joongna.com/search/realforce?sort=PRICE_DESC_SORT&page=2",
  );
});

test("builds sorted Mercari search URL", () => {
  assert.equal(
    buildMercariSearchUrl("realforce", "price-asc"),
    "https://jp.mercari.com/search?keyword=realforce&status=on_sale&sort=price&order=asc",
  );
});

test("adds the category filter to Mercari search URLs only when given", () => {
  assert.equal(
    buildMercariSearchUrl("リアルフォース", "newest", "3710"),
    "https://jp.mercari.com/search?keyword=%E3%83%AA%E3%82%A2%E3%83%AB%E3%83%95%E3%82%A9%E3%83%BC%E3%82%B9&category_id=3710&status=on_sale&sort=created_time&order=desc",
  );
});

test("builds newest Joongna and Mercari URLs", () => {
  assert.equal(
    buildJoongnaSearchUrl("realforce", "newest", 1),
    "https://web.joongna.com/search/realforce?sort=RECENT_SORT",
  );
  assert.equal(
    buildMercariSearchUrl("realforce", "newest"),
    "https://jp.mercari.com/search?keyword=realforce&status=on_sale&sort=created_time&order=desc",
  );
});

test("builds Bunjang search URLs with JSON sort values", () => {
  assert.equal(
    buildBunjangSearchUrl("realforce", "newest"),
    "https://m.bunjang.co.kr/keywords/realforce?sort=%5B%22latest%22%5D&redirect_global=false",
  );
  assert.equal(
    buildBunjangSearchUrl("realforce", "price-asc"),
    "https://m.bunjang.co.kr/keywords/realforce?sort=%5B%22price_asc%22%5D&redirect_global=false",
  );
  assert.equal(
    buildBunjangSearchUrl("realforce", "price-desc"),
    "https://m.bunjang.co.kr/keywords/realforce?sort=%5B%22price_desc%22%5D&redirect_global=false",
  );
});

test("adds the Bunjang global-redirect opt-out to product URLs", () => {
  assert.equal(
    withBunjangKoreaSite("https://m.bunjang.co.kr/products/429208339"),
    "https://m.bunjang.co.kr/products/429208339?redirect_global=false",
  );
});

test("builds Guheyo search URLs", () => {
  assert.equal(
    buildGuheyoSearchUrl("realforce", "newest"),
    "https://guheyo.com/search/sell?q=realforce",
  );
});

test("finds Mercari next page token URL", () => {
  assert.equal(
    findMercariNextUrl([
      "https://jp.mercari.com/item/m1",
      "https://jp.mercari.com/search?keyword=realforce&order=asc&page_token=v1%3A1&sort=price",
    ]),
    "https://jp.mercari.com/search?keyword=realforce&order=desc&page_token=v1%3A1&sort=created_time&status=on_sale",
  );
});

test("forces Mercari pagination URLs to use the on-sale status", () => {
  assert.equal(
    findMercariNextUrl([
      "https://jp.mercari.com/search?keyword=realforce&page_token=v1%3A2&status=sold_out&status=trading",
    ]),
    "https://jp.mercari.com/search?keyword=realforce&page_token=v1%3A2&status=on_sale&sort=created_time&order=desc",
  );
});
