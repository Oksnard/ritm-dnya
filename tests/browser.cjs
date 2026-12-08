const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
const { chromium } = require("playwright-core");
const { expect } = require("@playwright/test");

async function run() {
  const base = process.env.APP_URL || "http://127.0.0.1:8000";
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname))
    throw Error("Use a local test server.");
  const browser = await chromium.launch({
    ...(process.env.BROWSER_PATH
      ? { executablePath: process.env.BROWSER_PATH }
      : process.platform === "win32"
        ? { channel: "msedge" }
        : {}),
    headless: true,
  });
  const dir = process.env.SCREENSHOT_DIR;
  const errors = [];
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (action, key) =>
    page
      .locator(
        `[data-do="${action}"]${key === undefined ? "" : `[data-key="${key}"]`}`,
      )
      .first()
      .click();
  const shot = async (name, fullPage = false) => {
    if (!dir) return;
    await fs.mkdir(dir, { recursive: true });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: path.join(dir, name + ".png"),
      fullPage,
      animations: "disabled",
    });
  };
  const nav = async (hash) => {
    await page.locator(`nav a[href="#${hash}"]`).click();
    await page.waitForURL((u) => u.hash === "#" + hash);
  };
  try {
    await page.goto(base);
    await page.locator(".article h3").first().waitFor();
    assert.equal(await page.locator(".habit-row").count(), 3);
    await click("profile");
    await page.locator("input[name=birth]").fill("2099-01-01");
    await page.getByText("Сохранить профиль", { exact: true }).click();
    assert.match(
      await page.locator("#profile-error").innerText(),
      /не наступила/,
    );
    await page.locator("input[name=birth]").fill("2000-03-21"); // Fictional test input.
    assert.match(await page.locator("#birth-hint").innerText(), /Овен/);
    await page
      .locator(".chips label")
      .filter({ hasText: /^Наука$/ })
      .click();
    await shot("profile");
    await page.getByText("Сохранить профиль", { exact: true }).click();
    await expect(page.locator("dialog")).toBeHidden();
    await expect(page.locator(".article .topic").first()).toHaveText("Наука");
    await click("mark", "water");
    await click("mark", "book");
    await expect(page.locator(".progress-label strong")).toHaveText("2 из 3");
    await page.reload();
    await page.locator(".article h3").first().waitFor();
    assert.equal(
      await page.locator('[data-key="water"]').getAttribute("aria-pressed"),
      "true",
    );
    await shot("day", true);
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await shot("mobile", true);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await click("add");
    await page.locator("input[name=habit]").fill("Разминка");
    await page.getByText("Добавить привычку", { exact: true }).click();
    await expect(page.locator("dialog")).toBeHidden();
    await page.reload();
    await page.getByRole("button", { name: "Разминка", exact: true }).waitFor();
    const chosen = await page.locator(".day.selected").getAttribute("data-key");
    await page.locator(".day:not(.selected):not(.outside)").first().click();
    await expect(page.locator('[data-key="water"]')).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await click("day", chosen);
    await expect(page.locator('[data-key="water"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await click("history");
    assert.equal(
      await page.locator('.history td[aria-label="Выполнено"]').count(),
      2,
    );
    await click("history");
    const month = await page.locator(".month strong").innerText();
    await click("month", "1");
    assert.notEqual(await page.locator(".month strong").innerText(), month);
    await click("today");
    assert.equal(await page.locator(".month strong").innerText(), month);
    await click("horoscope");
    assert.match(await page.locator(".reading").innerText(), /Овен/);
    await click("close");
    await click("tarot");
    assert.equal(await page.locator(".card-choices button").count(), 3);
    await click("pick", "1");
    const card = await page.locator(".reading h3").innerText();
    await click("close");
    await click("dice");
    assert.equal(await page.locator(".die").count(), 0);
    await click("roll");
    const die = await page.locator(".reading h3").innerText();
    assert.match(die, /[1-6]/);
    await page.reload();
    await click("dice");
    assert.equal(await page.locator(".reading h3").innerText(), die);
    await click("close");
    await click("tarot");
    assert.equal(await page.locator(".reading h3").innerText(), card);
    await shot("tarot");
    await click("close");

    await nav("news");
    await page.locator(".article").first().waitFor();
    const topics = await page.locator(".article .topic").allTextContents();
    const neutral = topics.find((t) => t !== "Наука");
    const target = topics.find((t) => t !== neutral && t !== "Наука");
    assert.ok(
      target,
      "Need articles from at least three topics. Run with --offline for a fixed dataset.",
    );
    const candidate = page
      .locator("article")
      .filter({ has: page.getByText(target, { exact: true }) })
      .first();
    const position = () =>
      candidate.evaluate(
        (el) => Array.from(el.parentElement.children).indexOf(el) + 1,
      );
    const oldPos = await position();
    await candidate
      .getByRole("button", { name: "Интересно", exact: true })
      .click();
    await expect.poll(position).toBeLessThan(oldPos);
    await page
      .locator("article")
      .first()
      .getByRole("button", { name: "Не интересно", exact: true })
      .click();
    await expect.poll(position).toBe(1);
    console.log(`Observed promotion: ${target}, position ${oldPos} -> 1.`);
    await page.locator(".article summary").first().click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot("news");
    await nav("adapt");
    const targetWeight = page
      .locator(".weights tr")
      .filter({
        has: page.getByRole("rowheader", { name: target, exact: true }),
      })
      .locator("td")
      .last();
    assert.equal(await targetWeight.innerText(), "+2");
    assert.equal(await page.locator(".signal").count(), 2);
    await shot("adaptation");
    await page.reload();
    assert.equal(await targetWeight.innerText(), "+2");
    await click("reset");
    await click("confirm-reset");
    await expect(targetWeight).toHaveText("0");
    assert.equal(
      await page
        .locator(".weights tr")
        .filter({
          has: page.getByRole("rowheader", { name: "Наука", exact: true }),
        })
        .locator("td")
        .last()
        .innerText(),
      "+3",
    );

    // Isolate empty and error responses while exercising real UI entry points.
    const endpoint = /\/api\/news$/;
    let release;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    await page.route(endpoint, async (r) => {
      await pending;
      await r.fulfill({ json: { articles: [], sources: [], offline: false } });
    });
    await nav("news");
    await click("reload");
    await page.getByText(/Загружаем новости/).waitFor();
    release();
    await page.getByText(/В источниках пока нет/).waitFor();
    await page.unroute(endpoint);
    await page.route(endpoint, (r) => r.abort());
    await click("reload");
    await page.getByText(/Не удалось связаться/).waitFor();
    await page.unroute(endpoint);
    await click("reload");
    await page.locator(".article").first().waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS profile, date validation, calendar, habits, reload, readings, voting, reset, mobile layout and feed states.",
    );
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
