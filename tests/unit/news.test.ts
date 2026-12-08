import "reflect-metadata";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Test } from "@nestjs/testing";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { NewsModule } from "../../server/news/news.module.ts";
import {
  NewsService,
  RSS_READER,
  type Reader,
} from "../../server/news/news.service.ts";
import { parseRss, sources } from "../../server/news/rss.ts";
import { feedSchema, archiveSchema } from "../../shared/contracts.ts";

const archive = archiveSchema.parse(
  JSON.parse(readFileSync("data/archive.json", "utf8")),
);
const ok: Reader = async (source) =>
  archive.articles.filter((a) => a.source === source.name);
test("RSS normalizes time and titles, filters topics, validates origins and deduplicates", () => {
  const item = (url: string, date: string, category: string) =>
    `<item><title><![CDATA[Наука &amp; опыт]]></title><link>${url}</link><pubDate>${date}</pubDate><category>${category}</category></item>`;
  const stamp = "Tue, 08 Dec 2026 12:00:00 +0300",
    url = "https://lenta.ru/news/demo/";
  const rows = [
    item(url, stamp, "Культура"),
    item(url, stamp, "Культура"),
    item("https://example.com/n", stamp, "Спорт"),
    item(url + "x", "invalid", "Спорт"),
    item(url + "y", stamp, "Другое"),
  ];
  const result = parseRss(
    `<rss><channel>${rows.join("")}</channel></rss>`,
    sources[1],
  );
  assert.deepEqual(result, [
    {
      title: "Наука & опыт",
      url,
      topic: "culture",
      source: "Лента.ру",
      date: "2026-12-08T09:00:00.000Z",
    },
  ]);
  assert.equal(parseRss("<rss/>", sources[0]).length, 0);
  assert.throws(
    () => parseRss("<rss><channel></rss>", sources[0]),
    /Invalid RSS/,
  );
});
test("concurrent consumers share one load per source and the ten-minute cache", async () => {
  let now = 0,
    calls = 0;
  const service = new NewsService(
    { archive, offline: false, clock: () => now },
    async (s) => {
      calls++;
      return ok(s);
    },
  );
  const [a, b] = await Promise.all([service.getFeed(), service.getFeed()]);
  assert.equal(a, b);
  assert.equal(calls, 2);
  assert.ok(a.sources.every((s) => s.status === "live"));
  now = 599999;
  assert.equal(await service.getFeed(), a);
  now++;
  await service.getFeed();
  assert.equal(calls, 4);
});
test("partial failure uses source archive, recovers after one minute and keeps last good time", async () => {
  let now = 0,
    broken = true;
  const service = new NewsService(
    { archive, offline: false, clock: () => now },
    async (s) => {
      if (s.name === "N + 1" && broken) throw Error("timeout");
      return ok(s);
    },
  );
  const a = await service.getFeed();
  assert.deepEqual(
    a.sources.map((s) => s.status),
    ["archive", "live"],
  );
  assert.equal(a.sources[0].asOf, archive.asOf);
  broken = false;
  now = 59_999;
  assert.equal(await service.getFeed(), a);
  now++;
  const b = await service.getFeed();
  assert.deepEqual(
    b.sources.map((s) => s.status),
    ["live", "live"],
  );
  broken = true;
  now += 600_000;
  const c = await service.getFeed();
  assert.deepEqual(
    c.sources.map((s) => s.status),
    ["cached", "live"],
  );
  assert.equal(c.sources[0].asOf, b.sources[0].asOf);
});
test("empty or failed source retains labeled real records", async () => {
  const service = new NewsService(
    { archive, offline: false, clock: () => 0 },
    async (s) => {
      if (s.name === "N + 1") throw Error("timeout");
      return [];
    },
  );
  const feed = await service.getFeed();
  assert.equal(feed.articles.length, 20);
  assert.ok(feed.sources.every((s) => s.status === "archive"));
});
test("Nest HTTP handler serves valid offline DTO, cache headers, 404 and no upstream reads", async () => {
  let requests = 0;
  const module = await Test.createTestingModule({
    imports: [NewsModule.register({ archive, offline: true, clock: () => 0 })],
  })
    .overrideProvider(RSS_READER)
    .useValue(() => {
      requests++;
      throw Error("unexpected network");
    })
    .compile();
  const app = module.createNestApplication<NestFastifyApplication>(
    new FastifyAdapter(),
    { logger: false },
  );
  try {
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    const res = await app.inject({ method: "GET", url: "/api/news" });
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["cache-control"], "no-store");
    const feed = feedSchema.parse(res.json());
    assert.equal(feed.offline, true);
    assert.equal(new Set(feed.articles.map((a) => a.topic)).size, 5);
    assert.equal(requests, 0);
    assert.equal(
      (await app.inject({ method: "GET", url: "/api/missing" })).statusCode,
      404,
    );
  } finally {
    await app.close();
  }
});
