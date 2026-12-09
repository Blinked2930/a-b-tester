import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  quizzes: defineTable({
    slug: v.string(), // e.g., "default", "apgar-v2", "dec-release"
    title: v.string(),
    subtitle: v.string(),
    isDefault: v.optional(v.boolean()),
    randomizeSides: v.boolean(),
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

  responses: defineTable({
    quizSlug: v.string(),
    quizTitle: v.string(),
    midwife: v.string(),
    submittedAt: v.number(),
    answers: v.array(
      v.object({
        questionId: v.string(),
        questionTitle: v.string(),
        selectedSide: v.string(), // "A" | "B" | "UNANSWERED"
        selectedLabel: v.string(),
        winningBranch: v.optional(v.string()),
        reasons: v.array(v.string()),
        note: v.string(),
      })
    ),
  }).index("by_quiz", ["quizSlug", "submittedAt"]),
});