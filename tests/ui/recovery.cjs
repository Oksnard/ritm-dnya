const { expect } = require("@playwright/test");
const {
  assert,
  archive,
  btn,
  nav,
  storeKey,
  endpoint,
  origin,
  day,
  today,
  article,
} = require("./harness.cjs");
module.exports = function (test) {
  test("RSS loading, empty, partial outage, failed refresh, invalid response, retry and newly ranked article", async ({
    p,
    open,
  }) => {
    await open("news");
    await expect(p.locator("article")).toHaveCount(20);
    await expect(p.locator(".warning")).toContainText("режим архива");
    const science = archive.articles.find((a) => a.topic === "science"),
      up = article(p, science).getByRole("button", {
        name: "Интересно",
        exact: true,
      });
    await up.click();
    await expect(up).toHaveAttribute("aria-pressed", "true");
    let reply,
      requests = 0;
    await p.route(endpoint, async (route) => {
      requests++;
      await reply(route);
    });
    let release;
    const gate = new Promise((r) => {
      release = r;
    });
    reply = async (r) => {
      await gate;
      await r.fulfill({ json: { articles: [], sources: [], offline: false } });
    };
    await btn(p, "Обновить").click();
    await expect(p.getByText("Загружаем новости из RSS…")).toBeVisible();
    await btn(p, "Обновить ленту").click();
    release();
    await expect(p.getByText(/В источниках пока нет/)).toBeVisible();
    assert.equal(requests, 1);
    for (const invalid of [
      { status: 503, body: "Unavailable" },
      { contentType: "application/json", body: "{" },
      {
        json: {
          articles: [{ ...science, date: "unknown" }],
          sources: [],
          offline: false,
        },
      },
    ]) {
      reply = (r) => r.fulfill(invalid);
      await btn(p, "Обновить ленту").click();
      await expect(btn(p, "Повторить")).toBeVisible();
      reply = (r) =>
        r.fulfill({ json: { articles: [], sources: [], offline: false } });
      await btn(p, "Повторить").click();
      await expect(p.getByText(/В источниках пока нет/)).toBeVisible();
    }
    const newest = {
      ...science,
      title: "Контрольная запись теста",
      url: "https://nplus1.ru/test-fixture",
      date: "2030-01-01T10:00:00Z",
    };
    const fallback = {
      articles: [
        ...archive.articles.filter((a) => a.url !== science.url),
        newest,
      ],
      sources: [
        { name: "N + 1", status: "cached", asOf: archive.asOf },
        { name: "Лента.ру", status: "live", asOf: archive.asOf },
      ],
      offline: false,
    };
    reply = (r) => r.fulfill({ json: fallback });
    await btn(p, "Обновить ленту").click();
    await expect(p.locator(".warning")).toContainText("последняя загрузка");
    await expect(p.locator("article h3").first()).toContainText(newest.title);
    await nav(p, "adapt");
    await expect(p.locator(".signal")).toContainText(science.title);
  });
  test("v1 compatibility, concurrent tabs and external data clearing", async ({
    p,
    context,
    open,
  }) => {
    await open();
    await p.evaluate(
      ({ key, today }) =>
        localStorage.setItem(
          key,
          JSON.stringify({
            version: 1,
            profile: { birth: "1990-04-04", interests: ["sport"] },
            habits: [
              { id: "old", name: "Прежняя привычка", icon: "sprout" },
              { id: "other", name: "Вторая привычка", icon: "book" },
            ],
            marks: { [today]: ["old"] },
            draws: { [today]: { card: 2, die: 5 } },
            votes: {},
            selected: today,
          }),
        ),
      { key: storeKey, today },
    );
    await p.reload();
    await expect(btn(p, "Прежняя привычка")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await p.locator('[data-do="tarot"]').click();
    await expect(p.locator(".reading h3")).toHaveText("Мир");
    await btn(p, "Закрыть").click();
    const second = await context.newPage();
    await second.clock.setFixedTime(new Date(today + "T12:00:00+03:00"));
    await second.goto(origin.href);
    await Promise.all([
      btn(p, "Прежняя привычка").click(),
      btn(second, "Вторая привычка").click(),
    ]);
    for (const tab of [p, second]) {
      await expect(btn(tab, "Прежняя привычка")).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      await expect(btn(tab, "Вторая привычка")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }
    await day(second, "2024-02-28").click();
    await expect(day(p, "2024-02-28")).toHaveAttribute("aria-pressed", "true");
    await second.evaluate((k) => localStorage.removeItem(k), storeKey);
    await expect(btn(p, "Выпить стакан воды")).toBeVisible();
    await expect(day(p, today)).toHaveAttribute("aria-pressed", "true");
  });
  for (const mode of ["corrupt", "denied read", "quota"])
    test("temporary storage session: " + mode, async ({ p, open }) => {
      await p.addInitScript(
        ({ key, mode }) => {
          if (mode === "corrupt") localStorage.setItem(key, "broken");
          else if (mode === "denied read")
            Storage.prototype.getItem = () => {
              throw new Error("disabled");
            };
          else
            Storage.prototype.setItem = () => {
              throw new Error("quota");
            };
        },
        { key: storeKey, mode },
      );
      await open();
      const water = btn(p, "Выпить стакан воды");
      await water.click();
      await expect(water).toHaveAttribute("aria-pressed", "true");
      await expect(p.locator("main > .warning")).toBeVisible();
      await btn(p, "Выйти на прогулку").click();
      await expect(water).toHaveAttribute("aria-pressed", "true");
      if (mode === "corrupt")
        assert.equal(
          await p.evaluate((k) => localStorage.getItem(k), storeKey),
          "broken",
        );
      await p.reload();
      await expect(water).toHaveAttribute("aria-pressed", "false");
    });
};
