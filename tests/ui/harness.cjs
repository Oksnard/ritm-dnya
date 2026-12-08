const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test, expect } = require("@playwright/test");

const root = path.resolve(__dirname, "../..");
const archive = JSON.parse(
  fs.readFileSync(path.join(root, "data/archive.json"), "utf8"),
);
const topics = {
  science: "Наука",
  tech: "Наука и техника",
  culture: "Культура",
  travel: "Путешествия",
  sport: "Спорт",
};
const origin = new URL(process.env.APP_URL || "http://127.0.0.1:8186");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const endpoint = /\/api\/news$/;
const storeKey = "ritm-dnya:v1";
const today = "2024-02-29";

const day = (p, key) => p.locator(`.day[data-key="${key}"]`);
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const article = (p, a) =>
  p
    .locator("article")
    .filter({ has: p.getByRole("link", { name: a.title, exact: true }) });
const weightRow = (p, topic) =>
  p.locator(".weights tr").filter({
    has: p.getByRole("rowheader", { name: topics[topic], exact: true }),
  });
const nav = async (p, hash) => {
  await p.locator(`nav a[href="#${hash}"]`).click();
  await p.waitForURL((u) => u.hash === "#" + hash);
  await expect(p.locator(`nav a[href="#${hash}"]`)).toHaveAttribute(
    "aria-current",
    "page",
  );
};
const state = (p) =>
  p.evaluate((key) => JSON.parse(localStorage.getItem(key)), storeKey);
const close = async (p) => {
  await btn(p, "Закрыть").click();
  await p.locator("dialog").waitFor({ state: "hidden" });
};
const noOverflow = async (p) =>
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    `Horizontal overflow at ${p.viewportSize().width}px on ${p.url()}`,
  );
function workflowSuite(register) {
  const handled = new Set();
  test.beforeAll(async ({ request }) => {
    const response = await request.get(new URL("api/news", origin).href);
    const data = await response.json();
    assert.equal(data.offline, true, "Use an offline test server.");
    assert.equal(data.articles.length, archive.articles.length);
  });
  const scenario = (label, run) =>
    test(label, async ({ page: p, context }) => {
      const errors = [];
      const observe = (page) => {
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("requestfailed", (req) => {
          if (
            req.url().startsWith(origin.origin) &&
            !endpoint.test(req.url()) &&
            req.failure()?.errorText !== "net::ERR_ABORTED"
          )
            errors.push(req.url() + " " + req.failure()?.errorText);
        });
      };
      observe(p);
      context.on("page", observe);
      await context.exposeBinding("recordUiAction", (_, action) => {
        handled.add(action);
      });
      await context.addInitScript(() =>
        document.addEventListener(
          "click",
          (event) => {
            const button = event.target.closest("button[data-do]");
            if (button) window.recordUiAction(button.dataset.do);
          },
          true,
        ),
      );
      await p.clock.setFixedTime(new Date(today + "T12:00:00+03:00"));
      const open = async (hash = "day") => {
        await p.goto(new URL("#" + hash, origin).href);
        await p.locator("h1").waitFor();
      };
      await run({ p, context, open });
      assert.deepEqual(
        errors,
        [],
        "Uncaught browser errors and failed application assets",
      );
    });
  register(scenario);
  test("all distinct button actions in the interface were clicked", () => {
    const commands = [
      "add",
      "birth-for-horoscope",
      "choose-date",
      "close",
      "confirm-reset",
      "day",
      "dice",
      "history",
      "horoscope",
      "mark",
      "month",
      "pick",
      "profile",
      "reload",
      "reset",
      "roll",
      "tarot",
      "today",
      "vote",
    ].sort();
    assert.deepEqual([...handled].sort(), commands);
    console.log(
      commands.length + "/" + commands.length + " button commands clicked",
    );
  });
}
module.exports = {
  assert,
  archive,
  topics,
  today,
  endpoint,
  storeKey,
  origin,
  day,
  btn,
  article,
  weightRow,
  nav,
  state,
  close,
  noOverflow,
  workflowSuite,
};
