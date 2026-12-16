export const regions = {
  korea: { id: "korea", name: "Hàn Quốc", flag: "🇰🇷" },
  japan: { id: "japan", name: "Nhật Bản", flag: "🇯🇵" },
  usa: { id: "usa", name: "Mỹ", flag: "🇺🇸" },
};

export const marketDefinitions = {
  joongna: {
    id: "joongna",
    name: "Joongna",
    region: regions.korea.id,
    regionName: regions.korea.name,
    regionFlag: regions.korea.flag,
    currency: "KRW",
  },
  bunjang: {
    id: "bunjang",
    name: "Bunjang",
    region: regions.korea.id,
    regionName: regions.korea.name,
    regionFlag: regions.korea.flag,
    currency: "KRW",
  },
  guheyo: {
    id: "guheyo",
    name: "Guheyo",
    region: regions.korea.id,
    regionName: regions.korea.name,
    regionFlag: regions.korea.flag,
    currency: "KRW",
  },
  mercari: {
    id: "mercari",
    name: "Mercari",
    region: regions.japan.id,
    regionName: regions.japan.name,
    regionFlag: regions.japan.flag,
    currency: "JPY",
  },
  "yahoo-auctions": {
    id: "yahoo-auctions",
    name: "Yahoo! Auctions",
    region: regions.japan.id,
    regionName: regions.japan.name,
    regionFlag: regions.japan.flag,
    currency: "JPY",
  },
};

export const defaultMarkets = ["joongna", "bunjang", "guheyo", "mercari", "yahoo-auctions"];
export const supportedMarkets = Object.keys(marketDefinitions);
export const supportedSorts = ["price-asc", "price-desc", "newest"];

// Marketplace searches ignore case, so "KN35BT" and "kn35bt" are one keyword.
export function normalizeKeywords(value) {
  const rawKeywords = Array.isArray(value) ? value : String(value ?? "").split(",");
  return [
    ...new Set(rawKeywords.map((keyword) => String(keyword).trim().toLowerCase()).filter(Boolean)),
  ];
}
