import test from "node:test";
import assert from "node:assert/strict";
import { journalSchema } from "../../client/state/schema.ts";
import { defaults } from "../../client/state/model.ts";
import { feedSchema } from "../../shared/contracts.ts";
test("v1 journal retains existing draws, selections and feedback", () => {
  const legacy = defaults();
  legacy.draws["2024-02-29"] = { card: 0, die: 6 };
  legacy.profile.interests = ["culture"];
  legacy.votes["https://lenta.ru/example"] = {
    value: -1,
    title: "Пример",
    topic: "sport",
  };
  assert.deepEqual(journalSchema.parse(legacy), legacy);
});
test("invalid saved values do not reach component rendering", () => {
  for (const draw of [{ card: 8 }, { card: -1 }, { die: 0 }, { die: 7 }]) {
    assert.equal(
      journalSchema.safeParse({ ...defaults(), draws: { "2024-02-29": draw } })
        .success,
      false,
    );
  }
  assert.equal(
    journalSchema.safeParse({ ...defaults(), selected: "2024-02-30" }).success,
    false,
  );
  assert.equal(
    journalSchema.safeParse({ ...defaults(), version: 2 }).success,
    false,
  );
});
test("the API contract rejects unknown topics, invalid dates and missing status", () => {
  const article = {
    topic: "sport",
    source: "Источник",
    title: "Пример",
    date: "2026-12-08T00:00:00Z",
    url: "https://lenta.ru/example",
  };
  const feed = { offline: false, articles: [article], sources: [] };
  assert.ok(feedSchema.safeParse(feed).success);
  for (const bad of [
    { topic: "?" },
    { date: "yesterday" },
    { url: "not a URL" },
  ])
    assert.equal(
      feedSchema.safeParse({ ...feed, articles: [{ ...article, ...bad }] })
        .success,
      false,
    );
  assert.equal(
    feedSchema.safeParse({ ...feed, sources: [{ name: "Источник" }] }).success,
    false,
  );
});
