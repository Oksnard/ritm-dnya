import { z } from "zod";
import { topicSchema } from "../../shared/contracts.ts";

const day = z.iso.date();
const habit = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  icon: z.enum(["water", "drop", "book", "leaf", "sprout"]),
});
export const profileSchema = z.object({
  birth: z.union([z.literal(""), day]),
  interests: z.array(topicSchema),
});
export const journalSchema = z.object({
  version: z.literal(1),
  profile: profileSchema,
  habits: z.array(habit),
  selected: z.union([z.literal(""), day]),
  marks: z.record(day, z.array(z.string())),
  draws: z.record(
    day,
    z.object({
      card: z.number().int().min(0).max(7).optional(),
      die: z.number().int().min(1).max(6).optional(),
    }),
  ),
  votes: z.record(
    z.string(),
    z.object({
      topic: topicSchema,
      title: z.string(),
      value: z.union([z.literal(1), z.literal(-1)]),
    }),
  ),
});
export type Journal = z.infer<typeof journalSchema>;
export type Profile = Journal["profile"];
