// Groups of keywords that mean the same product in different languages.
// `variants` lists what to actually search on each region's markets.
const keywordGroups = [
  {
    names: ["realforce", "리얼포스", "リアルフォース"],
    variants: {
      korea: ["realforce", "리얼포스"],
      japan: ["realforce", "リアルフォース"],
    },
  },
];

function findGroup(keyword) {
  const normalized = keyword.trim().toLowerCase();
  return keywordGroups.find((group) => group.names.some((name) => name.toLowerCase() === normalized));
}

// Returns [{ query, keywords }]: the searches to run on a region, each with the
// user-entered keywords it satisfies (used to tag products so UI filters stay clean).
export function planKeywordSearches(keywords, region) {
  const plan = new Map();
  const add = (query, keyword) => {
    if (!plan.has(query)) plan.set(query, new Set());
    plan.get(query).add(keyword);
  };

  for (const keyword of keywords) {
    const variants = findGroup(keyword)?.variants[region];
    if (!variants) {
      add(keyword, keyword);
      continue;
    }
    for (const variant of variants) add(variant, keyword);
  }

  return [...plan].map(([query, tagged]) => ({ query, keywords: [...tagged] }));
}
