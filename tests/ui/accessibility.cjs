const { expect } = require("@playwright/test");
const { default: AxeBuilder } = require("@axe-core/playwright");
const { btn, nav, close } = require("./harness.cjs");

module.exports = function register(test) {
  test("accessibility of all sections and interactive dialog states", async ({
    p,
    open,
  }) => {
    async function audit(screen) {
      const { violations } = await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      const problems = violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map((n) => n.target),
      }));
      expect(problems, screen).toEqual([]);
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    await open();
    await p.locator(".article").first().waitFor();
    await audit("Мой день");
    const firstHabit = p.locator(".habit-row").first();
    await expect(firstHabit).toBeInViewport();
    await btn(p, "История привычек").click();
    await audit("История привычек");
    for (const [command, label] of [
      ["profile", "Профиль"],
      ["add", "Добавить"],
      ["horoscope", "Гороскоп"],
      ["tarot", "Карта Таро"],
      ["dice", "Кубик"],
    ]) {
      await p
        .locator('button[data-do="' + command + '"]')
        .first()
        .click();
      await audit(label);
      if (command === "tarot" || command === "dice") {
        await p
          .locator(
            command === "tarot" ? '[data-do="pick"]' : '[data-do="roll"]',
          )
          .first()
          .click();
        await audit(label + " с результатом");
      }
      await close(p);
    }
    await nav(p, "news");
    await p.locator("article summary").first().click();
    await p.locator('[data-do="vote"]').first().click();
    await audit("Новости с оценкой и объяснением");
    await nav(p, "adapt");
    await audit("Адаптация с оценкой");
    await btn(p, "Сбросить").click();
    await audit("Подтверждение сброса");
  });
};
