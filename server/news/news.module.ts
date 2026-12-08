import {
  Controller,
  Get,
  Header,
  Inject,
  Module,
  type DynamicModule,
} from "@nestjs/common";
import {
  NewsService,
  NEWS_OPTIONS,
  RSS_READER,
  type NewsOptions,
} from "./news.service.ts";
import { fetchSource } from "./rss.ts";
@Controller("api/news")
class NewsController {
  constructor(@Inject(NewsService) private readonly news: NewsService) {}
  @Get()
  @Header("Cache-Control", "no-store")
  list() {
    return this.news.getFeed();
  }
}
@Module({})
export class NewsModule {
  static register(options: NewsOptions): DynamicModule {
    return {
      module: NewsModule,
      controllers: [NewsController],
      providers: [
        NewsService,
        { provide: NEWS_OPTIONS, useValue: options },
        { provide: RSS_READER, useValue: fetchSource },
      ],
    };
  }
}
