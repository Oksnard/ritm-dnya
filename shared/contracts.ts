import { z } from "zod";

export const TOPICS = {
  science: "Наука",
  tech: "Наука и техника",
  culture: "Культура",
  travel: "Путешествия",
  sport: "Спорт",
} as const;
export type Topic = keyof typeof TOPICS;
export const topicIds = Object.keys(TOPICS) as Topic[];
export const topicSchema = z.enum([
  "science",
  "tech",
  "culture",
  "travel",
  "sport",
]);
const timestamp = z
  .string()
  .refine((value) => Number.isFinite(Date.parse(value)));
export const articleSchema = z.object({
  title: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  source: z.string().min(1),
  topic: topicSchema,
  date: timestamp,
});
export const sourceSchema = z.object({
  name: z.string(),
  status: z.enum(["live", "cached", "archive"]),
  asOf: timestamp,
});
export const feedSchema = z.object({
  articles: z.array(articleSchema),
  sources: z.array(sourceSchema),
  offline: z.boolean(),
});
export const archiveSchema = z.object({
  asOf: timestamp,
  articles: z.array(articleSchema),
});
export type Article = z.infer<typeof articleSchema>;
export type Feed = z.infer<typeof feedSchema>;
export type SourceStatus = z.infer<typeof sourceSchema>;
