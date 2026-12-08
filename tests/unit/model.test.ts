import type { Article } from "../../shared/contracts.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  validDay,
  birthdayError,
  age,
  zodiac,
  weights,
  ranked,
  react,
  toggleMark,
  addHabit,
  stablePick,
} from "../../client/state/model.ts";

test("calendar dates and birth dates reject overflow and the future", () => {
  assert.equal(validDay("2024-02-29"), true);
  for (const key of ["2025-02-29", "2024-13-01", "2024-2-2", ""])
    assert.equal(validDay(key), false);
  assert.notEqual(birthdayError("2027-01-01", "2026-12-08"), "");
  assert.equal(birthdayError("2026-12-08", "2026-12-08"), "");
  assert.notEqual(birthdayError("1899-12-31", "2026-12-08"), "");
});
test("age changes on birthday and zodiac changes at the boundary", () => {
  assert.equal(age("2000-12-08", "2026-12-07"), 25);
  assert.equal(age("2000-12-08", "2026-12-08"), 26);
  assert.equal(age("2000-02-29", "2025-02-28"), 24);
  assert.equal(zodiac("2000-03-20"), "Рыбы");
  assert.equal(zodiac("2000-03-21"), "Овен");
  assert.equal(zodiac("2000-12-31"), "Козерог");
});
test("marks are isolated by calendar date and toggle reversibly", () => {
  const s = defaults();
  toggleMark(s, "2026-12-08", "water");
  toggleMark(s, "2026-12-09", "book");
  toggleMark(s, "2026-12-08", "water");
  assert.deepEqual(s.marks, { "2026-12-09": ["book"] });
});
test("habit names normalize and reject duplicates and blank strings", () => {
  const s = defaults();
  assert.equal(addHabit(s, "  Сделать  зарядку ", "new"), "");
  assert.equal(s.habits.at(-1)?.name, "Сделать зарядку");
  assert.ok(addHabit(s, "сделать зарядку", "dup"));
  assert.ok(addHabit(s, " ", "empty"));
});
const a: Article = {
  source: "Источник",
  title: "A",
  url: "https://test.invalid/a",
  topic: "science",
  date: "2026-12-07T10:00:00Z",
};
const b: Article = {
  ...a,
  title: "B",
  url: "https://test.invalid/b",
  topic: "sport",
  date: "2026-12-08T10:00:00Z",
};
test("profile, positive and negative feedback, replacement, cancellation, reset", () => {
  const s = defaults();
  assert.deepEqual(ranked([a, b], s), [b, a]);
  s.profile.interests = ["science"];
  assert.deepEqual(ranked([a, b], s), [a, b]);
  assert.equal(weights(s).science.score, 3);
  react(s, b, 1);
  react(s, a, -1);
  assert.deepEqual(ranked([a, b], s), [b, a]);
  react(s, a, 1);
  assert.equal(weights(s).science.score, 5);
  react(s, a, 1);
  assert.equal(weights(s).science.score, 3);
  s.votes = {};
  assert.equal(weights(s).sport.learned, 0);
  assert.equal(weights(s).science.score, 3);
});
test("weights clamp symmetrically and undo recovers the true sum", () => {
  const s = defaults();
  for (let i = 0; i < 5; i++) react(s, { ...a, url: a.url + i }, 1);
  assert.equal(weights(s).science.learned, 6);
  for (let i = 0; i < 5; i++) react(s, { ...a, url: a.url + i }, -1);
  assert.equal(weights(s).science.learned, -6);
  assert.equal(weights(s).science.negative, 5);
  for (let i = 0; i < 3; i++) react(s, { ...a, url: a.url + i }, -1);
  assert.equal(weights(s).science.learned, -4);
});
test("stable tie-break and daily selection", () => {
  const c = { ...a, url: a.url + "x" };
  assert.deepEqual(ranked([c, a], defaults()), [a, c]);
  assert.equal(
    stablePick("2026-12-08", ["a", "b", "c"]),
    stablePick("2026-12-08", ["a", "b", "c"]),
  );
});
