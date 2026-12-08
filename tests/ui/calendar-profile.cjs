const { expect } = require("@playwright/test");
const {
  assert,
  today,
  day,
  btn,
  nav,
  state,
  close,
  noOverflow,
  topics,
  weightRow,
} = require("./harness.cjs");

module.exports = function register(test) {
  test("navigation links, skip link, history, deep links, focus and narrow layouts", async ({
    p,
    open,
  }) => {
    await open("news");
    await p.keyboard.press("Tab");
    assert.equal(
      await p.locator(".skip").evaluate((e) => e === document.activeElement),
      true,
    );
    await p.keyboard.press("Enter");
    await p.locator("main:focus").waitFor();
    assert.equal(
      await p.locator("h1").innerText(),
      "Новости для вас",
      "Skip to content must preserve the active screen",
    );
    await p.getByRole("link", { name: "Как устроена лента" }).click();
    await expect(p.locator("nav [aria-current]")).toHaveText("Адаптация");
    await p.getByRole("link", { name: "Посмотреть подборку" }).click();
    await expect(p.locator("h1")).toHaveText("Новости для вас");
    await p.goBack();
    await expect(p.locator("h1")).toHaveText("Адаптация ленты");
    await p.goForward();
    await expect(p.locator("h1")).toHaveText("Новости для вас");
    await p.locator(".brand").click();
    await p.getByRole("link", { name: "Вся лента" }).click();
    for (const hash of ["day", "news", "adapt"]) {
      await nav(p, hash);
      for (const width of [320, 390, 741, 1024, 1440]) {
        await p.setViewportSize({ width, height: 844 });
        await noOverflow(p);
      }
    }
    await open("missing");
    await expect(p.locator("h1")).toHaveText("Мой день");
  });

  test("date shortcut takes keyboard focus to the visible month and selecting a day updates the edition", async ({
    p,
    open,
  }) => {
    await open();
    const jump = btn(p, "Выбрать дату");
    await jump.focus();
    await p.keyboard.press("Enter");
    await expect(p.locator(".calendar .day.selected")).toBeFocused();
    await btn(p, "Следующий месяц").click();
    await jump.click();
    const first = p.locator(".calendar .day:not(.outside)").first();
    await expect(first).toBeFocused();
    const next = await first.getAttribute("data-key");
    await first.press("Enter");
    await expect(p.locator(".folio-date")).toHaveAttribute("datetime", next);
    await expect(jump).toBeFocused();
    await expect(p.locator(".calendar .day.selected")).toHaveAttribute(
      "data-key",
      next,
    );
  });

  test("modal cancellation by close, backdrop and Escape, keyboard save and focus return", async ({
    p,
    open,
  }) => {
    await open();
    await p.locator("article").first().waitFor();
    const add = btn(p, "Добавить");
    for (const mode of ["close", "esc", "outside", "save"]) {
      await add.click();
      const input = p.locator("[name=habit]");
      assert.equal(
        await input.evaluate((e) => e === document.activeElement),
        true,
      );
      await input.fill("Тест фокуса");
      if (mode === "close") await close(p);
      if (mode === "esc") await p.keyboard.press("Escape");
      if (mode === "outside") await p.mouse.click(2, 2);
      if (mode === "save") await input.press("Enter");
      await p.locator("dialog").waitFor({ state: "hidden" });
      assert.equal(
        await btn(p, "Тест фокуса").count(),
        Number(mode === "save"),
      );
      assert.equal(
        await add.evaluate((e) => e === document.activeElement),
        true,
        `Focus after ${mode}`,
      );
    }
  });

  test("birth form through horoscope, validation, age boundaries and all zodiac transitions", async ({
    p,
    open,
  }) => {
    await open();
    await p.locator('[data-do="horoscope"]').click();
    await btn(p, "Заполнить профиль").click();
    const birth = p.locator("[name=birth]"),
      save = btn(p, "Сохранить профиль");
    for (const [value, message] of [
      ["", "Укажите дату"],
      ["1899-12-31", "1900"],
      ["2024-03-01", "ещё не наступила"],
    ]) {
      await birth.fill(value);
      await save.click();
      assert.ok(
        (await p.locator("#profile-error").innerText()).includes(message),
      );
    }
    const cutoffs = [20, 19, 21, 20, 21, 21, 23, 23, 23, 23, 22, 22];
    const signs = [
      "Козерог",
      "Водолей",
      "Рыбы",
      "Овен",
      "Телец",
      "Близнецы",
      "Рак",
      "Лев",
      "Дева",
      "Весы",
      "Скорпион",
      "Стрелец",
      "Козерог",
    ];
    for (let i = 0; i < 12; i++)
      for (const delta of [-1, 0]) {
        await birth.fill(
          `2000-${String(i + 1).padStart(2, "0")}-${cutoffs[i] + delta}`,
        );
        assert.ok(
          (await p.locator("#birth-hint").innerText()).endsWith(
            signs[i + (delta === 0 ? 1 : 0)],
          ),
        );
      }
    for (const [value, expected] of [
      ["2000-03-01", 23],
      ["2000-02-29", 24],
      [today, 0],
      ["1900-01-01", 124],
    ]) {
      await birth.fill(value);
      assert.match(
        await p.locator("#birth-hint").innerText(),
        new RegExp("^" + expected + " "),
      );
    }
    await birth.fill("2000-02-29");
    await save.click();
    assert.equal(await p.locator(".reading h3").innerText(), "Рыбы");
    const reading = await p.locator(".reading p").innerText();
    await close(p);
    await p.reload();
    await p.locator('[data-do="horoscope"]').click();
    assert.equal(await p.locator(".reading p").innerText(), reading);
    await close(p);
    await btn(p, "Профиль").click();
    await birth.fill("");
    await save.click();
    await p.locator('[data-do="horoscope"]').click();
    assert.ok(await btn(p, "Заполнить профиль").isVisible());
  });

  test("all 32 sets of interests recalculate five weights and persist after reload", async ({
    p,
    open,
  }) => {
    await open("adapt");
    const names = Object.values(topics),
      keys = Object.keys(topics);
    for (let i = 0; i < 32; i++) {
      const mask = i ^ (i >> 1);
      await btn(p, "Изменить интересы").click();
      for (let j = 0; j < names.length; j++) {
        const checkbox = p.getByRole("checkbox", {
          name: names[j],
          exact: true,
        });
        if ((await checkbox.isChecked()) !== Boolean(mask & (1 << j)))
          await checkbox.locator("..").click();
      }
      await btn(p, "Сохранить профиль").click();
      await expect(p.locator("dialog")).toBeHidden();
      for (let j = 0; j < names.length; j++) {
        const expected = mask & (1 << j) ? "+3" : "0";
        await expect(weightRow(p, keys[j]).locator("td")).toHaveText([
          expected,
          "0",
          expected,
        ]);
      }
    }
    const selected = (await state(p)).profile.interests;
    await p.reload();
    await expect(p.locator(".pills .topic")).toHaveText(
      selected.map((k) => topics[k]),
    );
    await nav(p, "news");
    for (const name of ["Интересы", "Изменить интересы", "Профиль"]) {
      await btn(p, name).click();
      for (const [k, v] of Object.entries(topics))
        assert.equal(
          await p.getByRole("checkbox", { name: v, exact: true }).isChecked(),
          selected.includes(k),
        );
      await close(p);
    }
  });

  test("every date cell in leap February, adjacent months, year rollover and Today", async ({
    p,
    open,
  }) => {
    await open();
    await p.locator("article").first().waitFor();
    const cells = await p
      .locator(".day")
      .evaluateAll((els) => els.map((e) => e.dataset.key));
    assert.deepEqual(
      [cells.length, cells[0], cells.at(-1)],
      [35, "2024-01-29", "2024-03-03"],
    );
    const initial = await p.locator(".hero h2").innerText(),
      sayings = new Set();
    for (const key of cells) {
      await btn(p, "Сегодня").click();
      await expect(day(p, today)).toHaveAttribute("aria-pressed", "true");
      await day(p, key).click();
      await expect(day(p, key)).toHaveAttribute("aria-pressed", "true");
      assert.equal((await state(p)).selected, key);
      sayings.add(await p.locator(".hero h2").innerText());
    }
    assert.ok(sayings.size > 1);
    await btn(p, "Сегодня").click();
    await expect(p.locator(".hero h2")).toHaveText(initial);
    await btn(p, "Предыдущий месяц").click();
    await btn(p, "Предыдущий месяц").click();
    assert.match(await p.locator(".month strong").innerText(), /Декабрь 2023/);
    await btn(p, "Следующий месяц").click();
    assert.match(await p.locator(".month strong").innerText(), /Январь 2024/);
    await day(p, "2024-01-01").click();
    await expect(day(p, "2024-01-01")).toHaveAttribute("aria-pressed", "true");
    await p.reload();
    await expect(day(p, "2024-01-01")).toHaveAttribute("aria-pressed", "true");
  });

  test("all habit buttons, validation, limits, seven history columns, date isolation and persistence", async ({
    p,
    open,
  }) => {
    await open();
    await btn(p, "Добавить").click();
    const input = p.locator("[name=habit]"),
      submit = btn(p, "Добавить привычку");
    await submit.click();
    assert.equal(await input.evaluate((e) => e.validity.valueMissing), true);
    for (const [text, pattern] of [
      ["   ", /от 1 до 60/],
      [" пОчиТать   15 минут ", /уже есть/],
    ]) {
      await input.fill(text);
      await submit.click();
      await expect(p.locator("#habit-error")).toHaveText(pattern);
    }
    await input.fill("  Урок  «ритм & слух»  ");
    await submit.click();
    await btn(p, "Добавить").click();
    await input.fill("а".repeat(60));
    await input.press("End");
    await p.keyboard.type("b");
    assert.equal((await input.inputValue()).length, 60);
    await submit.click();
    const rows = p.locator(".habit-row");
    await expect(rows).toHaveCount(5);
    for (let i = 0; i < 5; i++) {
      const row = rows.nth(i);
      await row.click();
      await expect(row).toHaveAttribute("aria-pressed", "true");
      await row.click();
      await expect(row).toHaveAttribute("aria-pressed", "false");
      await row.click();
    }
    await expect(p.locator(".progress-label strong")).toHaveText("5 из 5");
    assert.equal(await day(p, today).locator("b").count(), 1);
    await noOverflow(p);
    await day(p, "2024-02-28").click();
    await expect(p.locator(".progress-label strong")).toHaveText("0 из 5");
    await btn(p, "Урок «ритм & слух»").click();
    await btn(p, "Сегодня").click();
    await expect(day(p, today)).toHaveAttribute("aria-pressed", "true");
    await p.reload();
    await btn(p, "История привычек").click();
    assert.equal(
      await p.locator(".history td[aria-label='Выполнено']").count(),
      6,
    );
    await noOverflow(p);
    const dates = await p
      .locator(".history thead button")
      .evaluateAll((els) => els.map((e) => e.dataset.key));
    for (const key of dates) {
      await btn(p, "Сегодня").click();
      await p.locator(`.history button[data-key="${key}"]`).click();
      await expect(day(p, key)).toHaveAttribute("aria-pressed", "true");
    }
    await btn(p, "К отметкам дня").click();
    for (let i = 0; i < 5; i++) await rows.nth(i).click();
    await expect(day(p, today).locator("b")).toHaveCount(0);
    assert.equal(await day(p, "2024-02-28").locator("b").count(), 1);
  });
};
