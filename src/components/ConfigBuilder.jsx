import React, { useState } from "react";
import { Plus, Trash2, Copy, Upload, GitBranch, ArrowLeft } from "lucide-react";
import { QUIZ_META, QUIZ_QUESTIONS } from "../quizConfig";

export function ConfigBuilder() {
  const [title, setTitle] = useState(QUIZ_META.title);
  const [subtitle, setSubtitle] = useState(QUIZ_META.subtitle);
  const [randomizeSides, setRandomizeSides] = useState(QUIZ_META.randomizeSides);
  const [webhookUrl, setWebhookUrl] = useState(QUIZ_META.webhookUrl);
  const [questions, setQuestions] = useState(QUIZ_QUESTIONS);
  const [copied, setCopied] = useState(false);

  const updateQuestion = (index, patch) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  };

  const updateSide = (index, sideKey, patch) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === index ? { ...q, [sideKey]: { ...q[sideKey], ...patch } } : q
      )
    );
  };

  const handleFileDrop = (index, sideKey, file) => {
    if (!file) return;
    // Automatically maps dropped file name to /images/<filename> inside public/images/
    updateSide(index, sideKey, { image: `/images/${file.name}` });
  };

  const addQuestion = () => {
    const nextNum = questions.length + 1;
    setQuestions((prev) => [
      ...prev,
      {
        id: `q${nextNum}`,
        title: `Comparison ${nextNum}`,
        prompt: "Which layout or wording is clearer in practice?",
        optionA: {
          label: "Option A",
          branch: `ab/q${nextNum}-variant-a`,
          image: `/images/q${nextNum}-a.png`,
        },
        optionB: {
          label: "Option B",
          branch: `ab/q${nextNum}-variant-b`,
          image: `/images/q${nextNum}-b.png`,
        },
      },
    ]);
  };

  const removeQuestion = (index) => {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  const generatedFile = `export const QUIZ_META = ${JSON.stringify(
    {
      title,
      subtitle,
      randomizeSides,
      webhookUrl,
      reasonChips: QUIZ_META.reasonChips,
    },
    null,
    2
  )};

export const QUIZ_QUESTIONS = ${JSON.stringify(questions, null, 2)};
`;

  const copyConfig = async () => {
    await navigator.clipboard.writeText(generatedFile);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Live Quiz View
          </a>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">
            A/B Quiz Config Generator
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Drop images from <code className="font-mono">public/images/</code> into each card,
            set GitHub branches, and copy into <code className="font-mono">src/quizConfig.js</code>.
          </p>
        </div>

        <button
          type="button"
          onClick={copyConfig}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black flex items-center gap-2 shadow-sm"
        >
          <Copy className="w-4 h-4" />
          {copied ? "Copied quizConfig.js!" : "Copy quizConfig.js"}
        </button>
      </div>

      {/* Global Settings */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 space-y-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-extrabold uppercase text-slate-400 mb-1">
              Quiz Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-extrabold uppercase text-slate-400 mb-1">
              Optional Google Apps Script Webhook URL
            </label>
            <input
              type="text"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-mono"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-extrabold uppercase text-slate-400 mb-1">
            Subtitle
          </label>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-medium"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={randomizeSides}
            onChange={(e) => setRandomizeSides(e.target.checked)}
            className="rounded text-indigo-600"
          />
          Randomize left/right order for midwives (prevents position bias)
        </label>
      </div>

      {/* Question Cards */}
      <div className="space-y-5">
        {questions.map((q, idx) => (
          <div
            key={q.id}
            className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Question {idx + 1} ({q.id})
              </span>
              <button
                type="button"
                onClick={() => removeQuestion(idx)}
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={q.title}
                onChange={(e) => updateQuestion(idx, { title: e.target.value })}
                placeholder="Question title"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-extrabold"
              />
              <input
                type="text"
                value={q.prompt}
                onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                placeholder="Prompt for midwives"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {["optionA", "optionB"].map((sideKey) => {
                const side = q[sideKey];
                const badge = sideKey === "optionA" ? "Side A" : "Side B";
                return (
                  <div
                    key={sideKey}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileDrop(idx, sideKey, e.dataTransfer.files?.[0]);
                    }}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="text-xs font-black uppercase text-slate-400">{badge}</div>

                    <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-3 text-center cursor-pointer hover:border-indigo-500 transition">
                      <Upload className="w-4 h-4 mx-auto mb-1 text-slate-400" />
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300 block">
                        Drop image file or click to pick
                      </span>
                      <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 break-all">
                        {side.image}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleFileDrop(idx, sideKey, e.target.files?.[0])}
                      />
                    </label>

                    <input
                      type="text"
                      value={side.label}
                      onChange={(e) => updateSide(idx, sideKey, { label: e.target.value })}
                      placeholder="Midwife-facing option label"
                      className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                    />

                    <div className="flex items-center gap-1.5">
                      <GitBranch className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={side.branch}
                        onChange={(e) => updateSide(idx, sideKey, { branch: e.target.value })}
                        placeholder="github-branch-name"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-indigo-600 dark:text-indigo-400"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addQuestion}
        className="mt-5 w-full py-3.5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600 font-extrabold text-sm flex items-center justify-center gap-2 transition"
      >
        <Plus className="w-4 h-4" />
        Add A/B Question
      </button>
    </div>
  );
}