import { launchBrowser } from "./browser.js";
import {
  extractMercariCard,
  isMercariSoldCard,
  normalizeMercariImages,
} from "./mercari-products.js";
import { buildMercariSearchUrl, findMercariNextUrl } from "./page-navigation.js";
import { extractMercariPostedAt } from "./product-date.js";
import { marketDefinitions } from "./registry.js";

export const mercariMarket = marketDefinitions.mercari;

// Japan-only: restrict searches to this Mercari category (keyboards).
const MERCARI_CATEGORY_ID = "3710";

const mercariProductSelector =
  'a[data-testid="thumbnail-link"][href*="/item/"], [data-testid="item-cell"] a[href*="/item/"]';

async function collectVisibleProducts(page) {
  return page.evaluate(
    (productSelector) =>
      [...document.querySelectorAll(productSelector)].map((anchor) => {
        const image = anchor.querySelector("img");
        const labelledElement = anchor.querySelector('[aria-label*="円"]') ?? anchor;
        const priceElement = anchor.querySelector('[data-testid="item-tile-price"]');
        const soldSticker = anchor.querySelector('[data-testid="thumbnail-sticker"][aria-label]');
        return {
          ariaLabel: labelledElement.getAttribute("aria-label") || "",
          priceText: priceElement?.textContent || "",
          imageAlt: image?.alt || "",
          url: anchor.href,
          image: image?.currentSrc || image?.src || "",
          stickerLabel: soldSticker?.getAttribute("aria-label") || "",
          stickerTestId: soldSticker?.getAttribute("data-testid") || "",
        };
      }),
    mercariProductSelector,
  );
}

export async function collectMercariCardsDuringScroll(page, limit, delayMs = 700) {
  const uniqueProducts = new Map();

  const collect = async () => {
    for (const card of await collectVisibleProducts(page)) {
      if (isMercariSoldCard(card)) continue;
      const product = extractMercariCard(card);
      if (product.name && product.price !== null && !uniqueProducts.has(product.url)) {
        uniqueProducts.set(product.url, product);
      }
    }
  };

  // Capture the initially rendered cards before Mercari virtualizes the grid.
  await collect();
  for (let pass = 0; pass < 20 && uniqueProducts.size < limit; pass += 1) {
    const state = await page.evaluate(() => {
      const before = window.scrollY;
      window.scrollBy(0, Math.max(window.innerHeight * 0.8, 600));
      return {
        moved: window.scrollY !== before,
        atBottom:
          window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 200,
      };
    });
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    await collect();
    if (state.atBottom || !state.moved) break;
  }
  return [...uniqueProducts.values()];
}

// Mercari converts tile prices to the visitor's geo-IP currency (VND, USD, ...).
// Blocking the rate lookup keeps the original yen prices that the parser expects.
export async function keepMercariPricesInYen(page) {
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    if (request.isInterceptResolutionHandled()) return;
    if (/\/getCurrencyConversionRate\//.test(request.url())) request.abort();
    else request.continue();
  });
}

export async function waitForMercariSearchState(page, timeout = 75000) {
  const handle = await page.waitForFunction(
    (productSelector) => {
      if (document.querySelector(productSelector)) return "products";
      if (document.querySelector('[data-testid="item-grid-empty-state"]')) return "empty";
      return false;
    },
    { timeout },
    mercariProductSelector,
  );
  try {
    return await handle.jsonValue();
  } finally {
    await handle.dispose();
  }
}

async function loadSearchPage(page, searchUrl, pageNumber, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await page.goto(searchUrl, {
        waitUntil: "domcontentloaded",
        timeout: 90000,
      });
      const status = response?.status() ?? 0;
      if ([403, 429, 503].includes(status)) {
        const text = await page
          .evaluate(() => document.body?.innerText?.slice(0, 500) || "")
          .catch(() => "");
        throw new Error(
          `Mercari blocked or unavailable: HTTP ${status}${text ? ` - ${text}` : ""}`,
        );
      }
      return await waitForMercariSearchState(page);
    } catch (error) {
      lastError = error;
      const diagnostic = await page
        .evaluate(() => ({
          title: document.title,
          url: location.href,
          text: document.body?.innerText?.slice(0, 300) || "",
        }))
        .catch(() => ({ title: "", url: page.url(), text: "" }));
      console.warn(
        `Mercari page ${pageNumber} attempt ${attempt}/${attempts} failed: ${error.message}`,
      );
      console.warn(`Mercari diagnostic: ${JSON.stringify(diagnostic)}`);
      if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, attempt * 4000));
    }
  }
  throw lastError;
}

export async function readMercariDetail(page, timeout = 10000) {
  await page.waitForSelector(".slick-list img[src]", { timeout });
  return page.evaluate(() => ({
    imageUrls: [...document.querySelectorAll(".slick-list img")].map(
      (image) => image.currentSrc || image.src,
    ),
    text: document.body.innerText,
  }));
}

export function finalizeMercariSearch(products, searchWasEmpty) {
  if (products.length > 0 || searchWasEmpty) return products;
  throw new Error("No valid Mercari products found");
}

async function enrichDetailImages(browser, products, concurrency = 2) {
  const enriched = [...products];
  let nextIndex = 0;

  async function worker() {
    const page = await browser.newPage();
    try {
      while (nextIndex < products.length) {
        const index = nextIndex++;
        const product = products[index];
        try {
          await page.goto(product.url, { waitUntil: "domcontentloaded", timeout: 90000 });
          const detail = await readMercariDetail(page);
          const images = normalizeMercariImages(detail.imageUrls);
          const posted = extractMercariPostedAt(detail.text);
          enriched[index] = {
            ...product,
            ...posted,
            images: images.length > 0 ? images : [product.image].filter(Boolean),
          };
          console.log(
            `Mercari images [${index + 1}/${products.length}]: ${enriched[index].images.length}`,
          );
        } catch (error) {
          enriched[index] = { ...product, images: [product.image].filter(Boolean) };
          console.warn(
            `Mercari images [${index + 1}/${products.length}] fallback: ${error.message}`,
          );
        }
      }
    } finally {
      await page.close();
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, products.length) }, worker));
  return enriched;
}

export async function crawlMercari({ keyword, limit, sort }) {
  console.log(`Crawling Mercari (limit: ${limit}, sort: ${sort})`);

  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await keepMercariPricesInYen(page);
    await page.setViewport({ width: 1440, height: 1200 });
    await page
      .goto("https://jp.mercari.com/", { waitUntil: "domcontentloaded", timeout: 90000 })
      .catch((error) => {
        console.warn(`Mercari homepage warmup skipped: ${error.message}`);
      });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const uniqueProducts = new Map();
    let searchWasEmpty = false;
    let searchUrl = buildMercariSearchUrl(keyword, sort, MERCARI_CATEGORY_ID);
    let pageNumber = 1;
    while (uniqueProducts.size < limit && searchUrl) {
      const previousCount = uniqueProducts.size;
      console.log(`Mercari search page ${pageNumber}: ${searchUrl}`);
      const searchState = await loadSearchPage(page, searchUrl, pageNumber);
      if (searchState === "empty") {
        searchWasEmpty = true;
        break;
      }
      for (const product of await collectMercariCardsDuringScroll(page, limit)) {
        if (!uniqueProducts.has(product.url)) uniqueProducts.set(product.url, product);
      }
      if (uniqueProducts.size === previousCount) break;
      const links = await page.evaluate(() =>
        [...document.querySelectorAll("a[href]")].map((anchor) => anchor.href),
      );
      searchUrl = findMercariNextUrl(links);
      pageNumber += 1;
    }

    const collectedProducts = [...uniqueProducts.values()];
    const products = (
      sort === "newest"
        ? collectedProducts
        : collectedProducts.sort((a, b) =>
            sort === "price-desc" ? b.price - a.price : a.price - b.price,
          )
    ).slice(0, limit);
    const validProducts = finalizeMercariSearch(products, searchWasEmpty);
    return validProducts.length > 0
      ? await enrichDetailImages(browser, validProducts)
      : validProducts;
  } finally {
    await browser.close();
  }
}
