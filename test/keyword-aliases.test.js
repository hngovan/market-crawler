import test from "node:test";
import assert from "node:assert/strict";

import { planKeywordSearches } from "../src/keyword-aliases.js";

const input = ["realforce", "fc660c", "kn35bt", "kb03bt", "리얼포스"];

test("Japan searches use Japanese and English Realforce names, never Korean", () => {
  const plan = planKeywordSearches(input, "japan");
  assert.deepEqual(
    plan.map((item) => item.query),
    ["realforce", "リアルフォース", "fc660c", "kn35bt", "kb03bt"],
  );
  assert.deepEqual(plan[1].keywords, ["realforce", "리얼포스"]);
});

test("Korea searches use English and Korean Realforce names, never Japanese", () => {
  const plan = planKeywordSearches(input, "korea");
  assert.deepEqual(
    plan.map((item) => item.query),
    ["realforce", "리얼포스", "fc660c", "kn35bt", "kb03bt"],
  );
});

test("keywords outside a group and unknown regions are searched as entered", () => {
  assert.deepEqual(planKeywordSearches(["fc660c"], "japan"), [
    { query: "fc660c", keywords: ["fc660c"] },
  ]);
  assert.deepEqual(
    planKeywordSearches(["realforce"], "usa").map((item) => item.query),
    ["realforce"],
  );
});
