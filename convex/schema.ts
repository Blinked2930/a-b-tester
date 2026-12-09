import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  quizzes: defineTable({
    slug: v.string(), // e.g., "default"
    title: v.string(),
    subtitle: v.string(),
    randomizeSides: v.boolean(),
    webhookUrl: v.optional(v.string()),
    reasonChips: v.array(v.string()),
    questions: v.array(
      v.object({
        id: v.string(),
        title: v.string(),
        prompt: v.string(),
        optionA: v.object({
          label: v.string(),
          branch: v.string(),
          imageUrl: v.optional(v.string()),
          storageId: v.optional(v.id("_storage")),
        }),
        optionB: v.object({
          label: v.string(),
          branch: v.string(),
          imageUrl: v.optional(v.string()),
          storageId: v.optional(v.id("_storage")),
        }),
      })
    ),
  }).index("by_slug", ["slug"]),
});