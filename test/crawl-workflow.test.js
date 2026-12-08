import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflowPath = new URL("../.github/workflows/crawl.yml", import.meta.url);
const panelPath = new URL("../index.html", import.meta.url);

test("crawl panel selects Yahoo Auctions by default", async () => {
  const panel = await readFile(panelPath, "utf8");

  assert.match(
    panel,
    /<input name="crawl-market" type="checkbox" value="yahoo-auctions" checked \/>\s*🇯🇵\s*Yahoo! Auctions/,
  );
});
