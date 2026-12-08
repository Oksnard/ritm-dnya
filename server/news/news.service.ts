import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Article, Feed, SourceStatus } from "../../shared/contracts.ts";
import { sources, type Source } from "./rss.ts";

export const NEWS_OPTIONS = Symbol("news options");
export const RSS_READER = Symbol("rss reader");
export type Reader = (source: Source) => Promise<Article[]>;
export interface NewsOptions {
  offline: boolean;
  clock: () => number;
  archive: { articles: Article[]; asOf: string };
}
interface Batch {
  articles: Article[];
  asOf: string;
}
@Injectable()
export class NewsService {
  private readonly log = new Logger(NewsService.name);
  private readonly latest = new Map<string, Batch>();
  private cache?: { until: number; feed: Feed };
  private pending?: Promise<Feed>;
  constructor(
    @Inject(NEWS_OPTIONS) private readonly options: NewsOptions,
    @Inject(RSS_READER) private readonly read: Reader,
  ) {}
  getFeed(): Promise<Feed> {
    if (this.cache && this.cache.until > this.options.clock())
      return Promise.resolve(this.cache.feed);
    this.pending ??= this.refresh().finally(() => {
      this.pending = undefined;
    });
    return this.pending;
  }
  private async batch(
    source: Source,
  ): Promise<{ articles: Article[]; source: SourceStatus }> {
    if (!this.options.offline) {
      try {
        const articles = await this.read(source);
        if (!articles.length) throw Error("empty source");
        const asOf = new Date(this.options.clock()).toISOString();
        this.latest.set(source.name, { articles, asOf });
        return {
          articles,
          source: { name: source.name, status: "live", asOf },
        };
      } catch {
        this.log.warn("RSS unavailable: " + source.name);
      }
    }
    const last = this.latest.get(source.name),
      snapshot = this.options.archive;
    return {
      articles:
        last?.articles ??
        snapshot.articles.filter((a) => a.source === source.name),
      source: {
        name: source.name,
        status: last ? "cached" : "archive",
        asOf: last?.asOf ?? snapshot.asOf,
      },
    };
  }
  private async refresh(): Promise<Feed> {
    const batches = await Promise.all(sources.map((s) => this.batch(s)));
    const feed: Feed = {
      articles: batches.flatMap((b) => b.articles),
      sources: batches.map((b) => b.source),
      offline: this.options.offline,
    };
    this.cache = {
      feed,
      until:
        this.options.clock() +
        (feed.sources.every((s) => s.status === "live") ? 600_000 : 60_000),
    };
    return feed;
  }
}
