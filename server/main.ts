import "reflect-metadata";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { z } from "zod";
import { NewsModule } from "./news/news.module.ts";
import { archiveSchema } from "../shared/contracts.ts";

const { values } = parseArgs({
  options: { port: { type: "string" }, offline: { type: "boolean" } },
});
const port = z.coerce
  .number()
  .int()
  .min(0)
  .max(65535)
  .parse(values.port ?? process.env.PORT ?? 8000);
const archive = archiveSchema.parse(
  JSON.parse(await readFile(resolve("data/archive.json"), "utf8")),
);
const app = await NestFactory.create<NestFastifyApplication>(
  NewsModule.register({
    archive,
    offline: values.offline ?? false,
    clock: Date.now,
  }),
  new FastifyAdapter(),
);
app.enableShutdownHooks();
app.useStaticAssets({ root: resolve("dist/client") });
await app.listen(port, process.env.BIND_HOST ?? "127.0.0.1");
console.log("Ритм дня — " + (await app.getUrl()));
