import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const DEFAULT_QUIZ = {
  slug: "default",
  title: "BirthTimer Beta — Quick UI & Wording Check",
  subtitle:
    "Tap the option that feels clearer and faster in a live birth room. Takes under 2 minutes.",
  randomizeSides: true,
  webhookUrl: "",
  reasonChips: [
    "Clearer clinical wording",
    "Faster to scan mid-birth",
    "Easier one-handed tap",
    "Less visual clutter",
  ],
  questions: [],
};

export const getQuiz = query({
  args: { slug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const slug = args.slug || "default";
    const doc = await ctx.db
      .query("quizzes")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .first();

    if (!doc) return DEFAULT_QUIZ;

    // Resolve fresh storage URLs if storageId exists
    const resolvedQuestions = await Promise.all(
      doc.questions.map(async (q) => {
        const imgA = q.optionA.storageId
          ? (await ctx.storage.getUrl(q.optionA.storageId)) || q.optionA.imageUrl
          : q.optionA.imageUrl;
        const imgB = q.optionB.storageId
          ? (await ctx.storage.getUrl(q.optionB.storageId)) || q.optionB.imageUrl
          : q.optionB.imageUrl;

        return {
          ...q,
          optionA: { ...q.optionA, imageUrl: imgA || "" },
          optionB: { ...q.optionB, imageUrl: imgB || "" },
        };
      })
    );

    return { ...doc, questions: resolvedQuestions };
  },
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const saveQuiz = mutation({
  args: {
    editorPin: v.string(),
    slug: v.optional(v.string()),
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
  },
  handler: async (ctx, args) => {
    const expectedPin = process.env.EDITOR_PIN || "1234";
    if (args.editorPin !== expectedPin) {
      throw new Error("Invalid Editor PIN");
    }

    const { editorPin, ...payload } = args;
    const slug = payload.slug || "default";

    const existing = await ctx.db
      .query("quizzes")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, { ...payload, slug });
      return existing._id;
    } else {
      return await ctx.db.insert("quizzes", { ...payload, slug });
    }
  },
});