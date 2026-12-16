export function formatKeywordTags(keywords = []) {
  return [
    ...new Set(keywords.map((keyword) => String(keyword).trim().toLowerCase()).filter(Boolean)),
  ];
}

export function formatSaleBadge(product = {}) {
  return product.saleType === "auction" ? "🔨 Đấu giá" : "";
}

export function formatMarketError(error = "") {
  const message = String(error).trim();
  if (/Joongna blocked by CloudFront\/WAF: HTTP 403/i.test(message)) {
    return "Joongna đang chặn truy cập tự động (HTTP 403). Dữ liệu cũ được giữ lại; hãy thử lại sau.";
  }
  return message;
}

export function hydrateProducts(market, products) {
  const crawlKeywords = market.crawl?.keywords?.length
    ? market.crawl.keywords
    : [market.crawl?.keyword].filter(Boolean);

  return products.map((product) => ({
    ...product,
    ...(product.image || product.images?.[0] ? { image: product.image || product.images[0] } : {}),
    market: product.market || market.id,
    marketName: product.marketName || market.name,
    region: product.region || market.region || "",
    regionName: product.regionName || market.regionName || "",
    regionFlag: product.regionFlag || market.regionFlag || "",
    currency: product.currency || market.currency,
    keywords: formatKeywordTags(product.keywords?.length ? product.keywords : crawlKeywords),
  }));
}
