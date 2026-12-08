const { expect } = require("@playwright/test");
const {
  assert,
  archive,
  topics,
  day,
  btn,
  article,
  weightRow,
  nav,
  state,
  close,
  noOverflow,
  today,
} = require("./harness.cjs");
module.exports = function (test) {
  test("all eight tarot outcomes, three slots, six die faces and independent daily results", async ({
    p,
    open,
  }) => {
    await open();
    const names = [
      "Солнце",
      "Звезда",
      "Мир",
      "Маг",
      "Отшельник",
      "Сила",
      "Колесо Фортуны",
      "Умеренность",
    ];
    // Control the entropy input, not the UI result. A separate smoke run uses real entropy.
    await p.evaluate(() => {
      window.entropy = [];
      const original = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (arr) => {
        if (!window.entropy.length) return original(arr);
        arr[0] = window.entropy.shift();
        return arr;
      };
    });
    for (let i = 0; i < 8; i++) {
      const key = `2024-02-${10 + i}`,
        slot = i % 3,
        deck = names.map((_, j) => j),
        choices = [(i + 1) % 8, (i + 2) % 8];
      choices.splice(slot, 0, i);
      const queue = choices.map((j) => {
        const n = deck.indexOf(j);
        deck.splice(n, 1);
        return n;
      });
      await day(p, key).click();
      await expect(day(p, key)).toHaveAttribute("aria-pressed", "true");
      await p.evaluate((q) => {
        window.entropy = q;
      }, queue);
      await p.locator('[data-do="tarot"]').click();
      await expect(p.locator(".card-choices button")).toHaveCount(3);
      await btn(p, "Выбрать карту " + (slot + 1)).click();
      await expect(p.locator(".reading h3")).toHaveText(names[i]);
      await close(p);
      await p.locator('[data-do="tarot"]').click();
      await expect(p.locator(".reading h3")).toHaveText(names[i]);
      await close(p);
    }
    await p.locator('[data-do="dice"]').click();
    await expect(p.locator(".die")).toHaveCount(0);
    for (let n = 1; n <= 6; n++) {
      await p.evaluate((v) => {
        window.entropy = [v];
      }, n - 1);
      await p.locator('[data-do="roll"]').click();
      await expect(p.locator(".reading h3")).toHaveText("Выпало " + n);
      await expect(p.locator(".die .on")).toHaveCount(n);
    }
    await close(p);
    await p.reload();
    await p.locator('[data-do="dice"]').click();
    await expect(p.locator(".reading h3")).toHaveText("Выпало 6");
    await close(p);
    await btn(p, "Сегодня").click();
    await expect(day(p, today)).toHaveAttribute("aria-pressed", "true");
    await p.locator('[data-do="dice"]').click();
    await expect(p.locator(".die")).toHaveCount(0);
    await close(p);
    await p.locator('[data-do="tarot"]').click();
    await expect(p.locator(".card-choices button")).toHaveCount(3);
  });
  test("each archive record, both vote buttons, cancellation, exact destination and explanations", async ({
    p,
    context,
    open,
  }) => {
    await open("news");
    await expect(p.locator("article")).toHaveCount(20);
    const sorted = [...archive.articles].sort(
      (a, b) =>
        Date.parse(b.date) - Date.parse(a.date) || (a.url < b.url ? -1 : 1),
    );
    assert.deepEqual(
      await p
        .locator("article h3 a")
        .evaluateAll((els) => els.map((e) => e.href)),
      sorted.map((a) => a.url),
    );
    // Exercise every outgoing click while keeping third-party content outside the deterministic suite.
    await context.route(/^https:\/\/(nplus1|lenta)\.ru\//, (r) =>
      r.fulfill({ contentType: "text/plain", body: "Publisher destination" }),
    );
    for (const a of archive.articles) {
      const row = article(p, a),
        summary = row.locator("summary"),
        up = row.getByRole("button", { name: "Интересно", exact: true }),
        down = row.getByRole("button", { name: "Не интересно", exact: true });
      await expect(row.locator(".topic")).toHaveText(topics[a.topic]);
      await expect(row).toContainText(a.source);
      assert.equal(
        Date.parse(await row.locator("time").getAttribute("datetime")),
        Date.parse(a.date),
      );
      await summary.click();
      await expect(row.locator("details p")).toContainText("Итого 0");
      await summary.click();
      const popupEvent = context.waitForEvent("page");
      await row.locator("h3 a").click();
      const popup = await popupEvent;
      await popup.waitForURL(a.url);
      assert.equal(await popup.evaluate(() => window.opener), null);
      await popup.close();
      for (const [button, flag, score] of [
        [up, true, "+2"],
        [down, true, "-2"],
        [down, false, "0"],
      ]) {
        await button.click();
        await expect(button).toHaveAttribute("aria-pressed", String(flag));
        await summary.click();
        await expect(row.locator("details p")).toContainText("Итого " + score);
        await summary.click();
      }
    }
    await noOverflow(p);
    assert.deepEqual((await state(p)).votes, {});
    await nav(p, "day");
    const preview = (await p.locator("article h3 a").allTextContents()).map(
      (s) => s.trim(),
    );
    assert.deepEqual(
      preview,
      sorted.slice(0, 3).map((a) => a.title),
    );
    for (const a of sorted.slice(0, 3)) {
      const row = article(p, a);
      await row.locator("summary").click();
      await expect(row.locator("details p")).toBeVisible();
      const button = row.getByRole("button", {
        name: "Интересно",
        exact: true,
      });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "false");
    }
  });
  test("positive and negative saturation, reset cancel/confirm and retained personal data", async ({
    p,
    open,
  }) => {
    await open("adapt");
    await expect(btn(p, "Сбросить")).toBeDisabled();
    await nav(p, "day");
    await btn(p, "Выпить стакан воды").click();
    await expect(btn(p, "Выпить стакан воды")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await btn(p, "Профиль").click();
    await p
      .getByRole("checkbox", { name: "Наука", exact: true })
      .locator("..")
      .click();
    await btn(p, "Сохранить профиль").click();
    await expect(p.locator("dialog")).toBeHidden();
    const records = archive.articles.filter((a) => a.topic === "science");
    for (const [vote, score] of [
      ["Интересно", "+6"],
      ["Не интересно", "-6"],
    ]) {
      await nav(p, "news");
      for (const a of records) {
        const button = article(p, a).getByRole("button", {
          name: vote,
          exact: true,
        });
        await button.click();
        await expect(button).toHaveAttribute("aria-pressed", "true");
      }
      await nav(p, "adapt");
      await expect(weightRow(p, "science").locator("td").nth(1)).toHaveText(
        score,
      );
      await expect(p.locator(".signal")).toHaveCount(4);
    }
    await btn(p, "Сбросить").click();
    await btn(p, "Отмена").click();
    await expect(p.locator(".signal")).toHaveCount(4);
    await btn(p, "Сбросить").click();
    await btn(p, "Сбросить оценки").click();
    await expect(btn(p, "Сбросить")).toBeDisabled();
    await expect(weightRow(p, "science").locator("td").last()).toHaveText("+3");
    await p.reload();
    await expect(p.locator(".signal")).toHaveCount(0);
    await nav(p, "day");
    await expect(btn(p, "Выпить стакан воды")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
};
