export function buildJoongnaSearchUrl(keyword, sort, page = 1) {
  const url = new URL(`/search/${encodeURIComponent(keyword)}`, "https://web.joongna.com");
  const sortValue = {
    "price-asc": "PRICE_ASC_SORT",
    "price-desc": "PRICE_DESC_SORT",
    newest: "RECENT_SORT",
  }[sort];
  url.searchParams.set("sort", sortValue);
  if (page > 1) url.searchParams.set("page", String(page));
  return url.href;
}

export function buildMercariSearchUrl(keyword, sort, categoryId = "") {
  const url = new URL("/search", "https://jp.mercari.com");
  url.searchParams.set("keyword", keyword);
  if (categoryId) url.searchParams.set("category_id", categoryId);
  url.searchParams.set("status", "on_sale");
  url.searchParams.set("sort", sort === "newest" ? "created_time" : "price");
  url.searchParams.set("order", sort === "price-desc" || sort === "newest" ? "desc" : "asc");
  return url.href;
}

export function buildBunjangSearchUrl(keyword, sort) {
  const url = new URL(`/keywords/${encodeURIComponent(keyword)}`, "https://m.bunjang.co.kr");
  const sortValue = {
    "price-asc": "price_asc",
    "price-desc": "price_desc",
    newest: "latest",
  }[sort];
  url.searchParams.set("sort", JSON.stringify([sortValue]));
  return withBunjangKoreaSite(url.href);
}

// Bunjang redirects non-Korean visitors (by IP) to globalbunjang.com via
// client-side JS; this query flag opts out of that redirect.
export function withBunjangKoreaSite(value) {
  const url = new URL(value);
  url.searchParams.set("redirect_global", "false");
  return url.href;
}

export function buildGuheyoSearchUrl(keyword) {
  const url = new URL("/search/sell", "https://guheyo.com");
  url.searchParams.set("q", keyword);
  return url.href;
}

export function buildYahooAuctionsSearchUrl(keyword, sort, page = 1) {
  const url = new URL("/search/search", "https://auctions.yahoo.co.jp");
  url.searchParams.set("p", keyword);
  url.searchParams.set("s1", sort === "newest" ? "new" : "cbids");
  url.searchParams.set("o1", sort === "price-desc" || sort === "newest" ? "d" : "a");
  if (page > 1) url.searchParams.set("b", String((page - 1) * 50 + 1));
  return url.href;
}

export function findMercariNextUrl(urls) {
  for (const candidate of urls) {
    try {
      const url = new URL(candidate);
      if (!url.searchParams.has("page_token")) continue;
      url.searchParams.set("status", "on_sale");
      url.searchParams.set("sort", "created_time");
      url.searchParams.set("order", "desc");
      return url.href;
    } catch {
      // Ignore malformed links and keep looking for a valid pagination URL.
    }
  }
  return "";
}
