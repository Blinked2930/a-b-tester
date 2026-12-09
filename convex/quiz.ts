import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const FALLBACK_QUIZ = {
  slug: "default",
  title: "BirthTimer Beta — Quick UI & Wording Check",
  subtitle:
    "Tap the option that feels clearer and faster in a live birth room. Takes under 2 minutes.",
  isDefault: true,
  randomizeSides: true,
  reasonChips: [
    "Clearer clinical wording",
    "Faster to scan mid-birth",
    "Easier one-handed tap",
    "Less visual clutter",
  ],
  questions: [],
};

function checkPin(editorPin: string) {
  const expectedPin = process.env.EDITOR_PIN || "1234";
  if (editorPin !== expectedPin) {
    throw new Error("Invalid Editor PIN");
  }
}

export const listQuizzes = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("quizzes").order("desc").collect();
    return all.map((q) => ({
      _id: q._id,
      slug: q.slug,
      title: q.title,
      isDefault: Boolean(q.isDefault),
      questionCount: q.questions.length,
    }));
  },
});

export const getQuiz = query({
  args: { slug: v.optional(v.string()) },
  handler: async (ctx, args) => {
    let doc = null;

    if (args.slug) {
      doc = await ctx.db
        .query("quizzes")
        .withIndex("by_slug", (q) => q.eq("slug", args.slug!))
        .first();
    } else {
      const all = await ctx.db.query("quizzes").collect();
      doc =
        all.find((q) => q.isDefault) ||
        all.find((q) => q.slug === "default") ||
        all[0] ||
        null;
    }

    if (!doc) return FALLBACK_QUIZ;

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
    slug: v.string(),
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
  },
  handler: async (ctx, args) => {
    checkPin(args.editorPin);

    const { editorPin, ...payload } = args;
    const cleanSlug =
      payload.slug
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "default";

    // If marking this quiz as default, unmark others
    if (payload.isDefault) {
      const all = await ctx.db.query("quizzes").collect();
      for (const item of all) {
        if (item.isDefault && item.slug !== cleanSlug) {
          await ctx.db.patch(item._id, { isDefault: false });
        }
      }
    }

    const existing = await ctx.db
      .query("quizzes")
      .withIndex("by_slug", (q) => q.eq("slug", cleanSlug))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, { ...payload, slug: cleanSlug });
      return cleanSlug;
    } else {
      await ctx.db.insert("quizzes", { ...payload, slug: cleanSlug });
      return cleanSlug;
    }
  },
});

export const deleteQuiz = mutation({
  args: {
    editorPin: v.string(),
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    checkPin(args.editorPin);
    const existing = await ctx.db
      .query("quizzes")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();
    if (existing) {
      await ctx.db.delete(existing._id);
    }
  },
});

export const submitResponse = mutation({
  args: {
    quizSlug: v.string(),
    quizTitle: v.string(),
    midwife: v.string(),
    answers: v.array(
      v.object({
        questionId: v.string(),
        questionTitle: v.string(),
        selectedSide: v.string(),
        selectedLabel: v.string(),
        winningBranch: v.optional(v.string()),
        reasons: v.array(v.string()),
        note: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("responses", {
      ...args,
      submittedAt: Date.now(),
    });
  },
});

export const getResponses = query({
  args: { quizSlug: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("responses")
      .withIndex("by_quiz", (q) => q.eq("quizSlug", args.quizSlug))
      .order("desc")
      .collect();
  },
});