import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Copy,
  Upload,
  GitBranch,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Files,
  Wand2,
} from "lucide-react";
import { QUIZ_META, QUIZ_QUESTIONS } from "../quizConfig";

function slugifyBranch(text) {
  const clean = (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return `ab/${clean || "variant"}`;
}

export function ConfigBuilder() {
  const [title, setTitle] = useState(QUIZ_META.title);
  const [subtitle, setSubtitle] = useState(QUIZ_META.subtitle);
  const [randomizeSides, setRandomizeSides] = useState(QUIZ_META.randomizeSides);
  const [webhookUrl, setWebhookUrl] = useState(QUIZ_META.webhookUrl);
  const [questions, setQuestions] = useState(QUIZ_QUESTIONS);
  const [dragTarget, setDragTarget] = useState(null);
  const [copied, setCopied] = useState(false);

  const updateQuestion = (index, patch) => {
    setQuestions((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  };

  const updateSide = (index, sideKey, patch) => {
    setQuestions((prev) =>
      prev.map((item, i) =>
        i === index ? { ...item, [sideKey]: { ...item[sideKey], ...patch } } : item
      )
    );
  };

  const handleFile = (index, sideKey, file) => {
    if (!file) return;
    const mappedPath = `/images/${file.name}`;
    const currentLabel = questions[index]?.[sideKey]?.label;
    const defaultSideLabel = sideKey === "optionA" ? "Option A" : "Option B";
    const niceName = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ");

    updateSide(index, sideKey, {
      image: mappedPath,
      label:
        !currentLabel || currentLabel === defaultSideLabel ? niceName : currentLabel,
    });
  };

  const addQuestion = () => {
    const nextNum = questions.length + 1;
    const id = `q${nextNum}-${Date.now().toString().slice(-3)}`;
    setQuestions((prev) => [
      ...prev,
      {
        id,
        title: `Comparison ${nextNum}`,
        prompt: "Which layout or wording is clearer in practice?",
        optionA: {
          label: "Option A",
          branch: `ab/q${nextNum}-option-a`,
          image: `/images/q${nextNum}-a.png`,
        },
        optionB: {
          label: "Option B",
          branch: `ab/q${nextNum}-option-b`,
          image: `/images/q${nextNum}-b.png`,
        },
      },
    ]);
  };

  const duplicateQuestion = (index) => {
    const source = questions[index];
    if (!source) return;
    const copy = {
      ...source,
      id: `${source.id}-copy-${Date.now().toString().slice(-3)}`,
      title: `${source.title} (Copy)`,
      optionA: { ...source.optionA },
      optionB: { ...source.optionB },
    };
    setQuestions((prev) => [
      ...prev.slice(0, index + 1),
      copy,
      ...prev.slice(index + 1),
    ]);
  };

  const moveQuestion = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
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
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <a
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Midwife Quiz View</span>
            </a>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              A/B Quiz Builder
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Put screenshots in <code className="font-mono">public/images/</code>, drop or
              type filenames below, set GitHub branches, and copy into{" "}
              <code className="font-mono">src/quizConfig.js</code>.
            </p>
          </div>

          <button
            type="button"
            onClick={copyConfig}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition"
          >
            <Copy className="w-4 h-4 shrink-0" />
            <span>{copied ? "Copied quizConfig.js!" : "Copy quizConfig.js"}</span>
          </button>
        </div>

        {/* Quiz Metadata */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Quiz Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Google Apps Script Webhook (Optional)
              </label>
              <input
                type="text"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Subtitle / Instructions
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={randomizeSides}
              onChange={(e) => setRandomizeSides(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Randomize left/right card placement for midwives</span>
          </label>
        </div>

        {/* Questions */}
        <div className="space-y-5">
          {questions.map((item, idx) => (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Question {idx + 1}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveQuestion(idx, -1)}
                    title="Move up"
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === questions.length - 1}
                    onClick={() => moveQuestion(idx, 1)}
                    title="Move down"
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateQuestion(idx)}
                    title="Duplicate question"
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Files className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeQuestion(idx)}
                    title="Delete question"
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => updateQuestion(idx, { title: e.target.value })}
                  placeholder="Topic / Question Title"
                  className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-extrabold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  type="text"
                  value={item.prompt}
                  onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                  placeholder="Question prompt for midwives"
                  className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: "optionA", heading: "Branch A" },
                  { key: "optionB", heading: "Branch B" },
                ].map(({ key, heading }) => {
                  const side = item[key];
                  const dropKey = `${idx}-${key}`;
                  const isDragging = dragTarget === dropKey;

                  return (
                    <div
                      key={key}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragTarget(dropKey);
                      }}
                      onDragLeave={() => setDragTarget(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragTarget(null);
                        handleFile(idx, key, e.dataTransfer.files?.[0]);
                      }}
                      className={`p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border transition space-y-3 ${
                        isDragging
                          ? "border-indigo-500 ring-2 ring-indigo-500/30"
                          : "border-slate-200/80 dark:border-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {heading}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateSide(idx, key, { branch: slugifyBranch(side.label) })
                          }
                          title="Generate branch slug from label"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          <Wand2 className="w-3 h-3" />
                          <span>Slug</span>
                        </button>
                      </div>

                      {/* Drag / Pick + Live Preview */}
                      <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-3 text-center cursor-pointer hover:border-indigo-500 transition bg-white/70 dark:bg-slate-900/60">
                        {side.image && (
                          <img
                            src={side.image}
                            alt={side.label || heading}
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                            className="w-full h-24 object-contain rounded-lg mb-2 bg-slate-100 dark:bg-slate-950"
                          />
                        )}
                        <Upload className="w-4 h-4 mx-auto mb-1 text-slate-400" />
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                          Drop image or click to select
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleFile(idx, key, e.target.files?.[0])}
                        />
                      </label>

                      <input
                        type="text"
                        value={side.image}
                        onChange={(e) => updateSide(idx, key, { image: e.target.value })}
                        placeholder="/images/filename.png (or leave blank for text-only)"
                        className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300"
                      />

                      <input
                        type="text"
                        value={side.label}
                        onChange={(e) => updateSide(idx, key, { label: e.target.value })}
                        placeholder="Label shown to midwives"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-extrabold"
                      />

                      <div className="flex items-center gap-1.5">
                        <GitBranch className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <input
                          type="text"
                          value={side.branch}
                          onChange={(e) => updateSide(idx, key, { branch: e.target.value })}
                          placeholder="ab/your-github-branch"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono text-indigo-600 dark:text-indigo-400 font-bold"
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
          className="mt-5 w-full py-3.5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600 font-extrabold text-sm inline-flex items-center justify-center gap-2 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Add Another A/B Question</span>
        </button>
      </div>
    </div>
  );
}