import { XMLParser, XMLValidator } from "fast-xml-parser";
import { z } from "zod";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { Article, Topic } from "../../shared/contracts.ts";

export const sources = [
  { name: "N + 1", url: "https://nplus1.ru/rss" },
  { name: "Лента.ру", url: "https://lenta.ru/rss/news" },
] as const;
export type Source = (typeof sources)[number];
const categories: Record<string, Topic> = {
  "Наука и техника": "tech",
  Спорт: "sport",
  Культура: "culture",
  Путешествия: "travel",
};
const xmlParser = new XMLParser({
  parseTagValue: false,
  ignoreAttributes: true,
  isArray: (_, path) => path === "rss.channel.item",
});
const fields = z.object({
  title: z.string(),
  link: z.string(),
  pubDate: z.string(),
  category: z.unknown().optional(),
});
export function parseRss(xml: string, source: Source): Article[] {
  if (XMLValidator.validate(xml) !== true) throw Error("Invalid RSS XML");
  const origin = new URL(source.url).origin;
  const items: unknown = xmlParser.parse(xml)?.rss?.channel?.item;
  if (!Array.isArray(items)) return [];
  const records = new Map<string, Article>();
  for (const raw of items) {
    const result = fields.safeParse(raw);
    if (!result.success) continue;
    const { title, link, pubDate, category } = result.data;
    const url = URL.parse(link),
      time = Date.parse(pubDate);
    const topic =
      source.name === "N + 1"
        ? "science"
        : Object.hasOwn(categories, String(category))
          ? categories[String(category)]
          : undefined;
    if (
      !url ||
      url.origin !== origin ||
      !topic ||
      !Number.isFinite(time) ||
      !title.trim() ||
      records.has(url.href)
    )
      continue;
    records.set(url.href, {
      title: title.replaceAll("&amp;", "&").trim().replace(/\s+/g, " "),
      url: url.href,
      topic,
      source: source.name,
      date: new Date(time).toISOString(),
    });
  }
  return [...records.values()].sort(
    (a, b) => Date.parse(b.date) - Date.parse(a.date),
  );
}

const maxBytes = 2_000_000;
const execute = promisify(execFile);
async function nativeRead(url: string) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(7000),
    redirect: "error",
  });
  if (!res.ok || !res.body) throw Error("RSS unavailable");
  const reader = res.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        throw Error("RSS too large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString("utf8");
}
export async function fetchSource(source: Source) {
  let xml: string;
  try {
    // curl enforces a total deadline and uses the platform's network configuration.
    const r = await execute(
      "curl",
      [
        "-q",
        "--fail",
        "--silent",
        "--show-error",
        "--location",
        "--proto",
        "=https",
        "--proto-redir",
        "=https",
        "--max-time",
        "8",
        "--max-filesize",
        String(maxBytes),
        source.url,
      ],
      {
        maxBuffer: maxBytes,
        timeout: 9500,
        windowsHide: true,
        encoding: "utf8",
      },
    );
    xml = r.stdout;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    xml = await nativeRead(source.url);
  }
  return parseRss(xml, source);
}
