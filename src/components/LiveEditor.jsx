import React, { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import {
  Plus,
  Trash2,
  Save,
  Upload,
  GitBranch,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Lock,
  Loader2,
  CheckCircle2,
  X,
} from "lucide-react";

export function LiveEditor() {
  const remoteQuiz = useQuery(api.quiz.getQuiz, { slug: "default" });
  const saveQuiz = useMutation(api.quiz.saveQuiz);
  const generateUploadUrl = useMutation(api.quiz.generateUploadUrl);

  const [pin, setPin] = useState(() => sessionStorage.getItem("ab_editor_pin") || "");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [randomizeSides, setRandomizeSides] = useState(true);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [reasonChips, setReasonChips] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  const [uploadingKey, setUploadingKey] = useState(null);
  const [dragKey, setDragKey] = useState(null);
  const [status, setStatus] = useState({ type: "idle", message: "" });

  useEffect(() => {
    if (remoteQuiz && !hydrated) {
      setTitle(remoteQuiz.title);
      setSubtitle(remoteQuiz.subtitle);
      setRandomizeSides(remoteQuiz.randomizeSides);
      setWebhookUrl(remoteQuiz.webhookUrl || "");
      setReasonChips(remoteQuiz.reasonChips || []);
      setQuestions(remoteQuiz.questions || []);
      setHydrated(true);
    }
  }, [remoteQuiz, hydrated]);

  const updateQuestion = (index, patch) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, ...patch } : q))
    );
  };

  const updateSide = (index, sideKey, patch) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === index ? { ...q, [sideKey]: { ...q[sideKey], ...patch } } : q
      )
    );
  };

  const handleImageUpload = async (index, sideKey, file) => {
    if (!file) return;
    const key = `${index}-${sideKey}`;
    setUploadingKey(key);
    setStatus({ type: "idle", message: "" });

    try {
      const postUrl = await generateUploadUrl();
      const result = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!result.ok) throw new Error("Upload failed");
      const { storageId } = await result.json();

      // Local preview immediately + persist storageId on save
      const localPreview = URL.createObjectURL(file);
      updateSide(index, sideKey, {
        storageId,
        imageUrl: localPreview,
      });
    } catch (err) {
      setStatus({ type: "error", message: `Image upload failed: ${err.message}` });
    } finally {
      setUploadingKey(null);
    }
  };

  const addQuestion = () => {
    const next = questions.length + 1;
    setQuestions((prev) => [
      ...prev,
      {
        id: `q-${Date.now()}`,
        title: `Comparison ${next}`,
        prompt: "Which layout or wording is clearer in a live birth?",
        optionA: {
          label: "Option A",
          branch: `ab/q${next}-option-a`,
          imageUrl: "",
        },
        optionB: {
          label: "Option B",
          branch: `ab/q${next}-option-b`,
          imageUrl: "",
        },
      },
    ]);
  };

  const moveQuestion = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeQuestion = (index) => {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  const handlePublish = async () => {
    if (!pin.trim()) {
      setStatus({ type: "error", message: "Enter your Editor PIN before publishing." });
      return;
    }

    setStatus({ type: "saving", message: "Publishing live to Vercel..." });
    try {
      sessionStorage.setItem("ab_editor_pin", pin.trim());

      // Strip blob: URLs before sending to Convex; Convex resolves storageId automatically
      const cleanQuestions = questions.map((q) => ({
        id: q.id,
        title: q.title,
        prompt: q.prompt,
        optionA: {
          label: q.optionA.label,
          branch: q.optionA.branch,
          ...(q.optionA.storageId ? { storageId: q.optionA.storageId } : {}),
          ...(q.optionA.imageUrl && !q.optionA.imageUrl.startsWith("blob:")
            ? { imageUrl: q.optionA.imageUrl }
            : {}),
        },
        optionB: {
          label: q.optionB.label,
          branch: q.optionB.branch,
          ...(q.optionB.storageId ? { storageId: q.optionB.storageId } : {}),
          ...(q.optionB.imageUrl && !q.optionB.imageUrl.startsWith("blob:")
            ? { imageUrl: q.optionB.imageUrl }
            : {}),
        },
      }));

      await saveQuiz({
        editorPin: pin.trim(),
        slug: "default",
        title,
        subtitle,
        randomizeSides,
        webhookUrl,
        reasonChips,
        questions: cleanQuestions,
      });

      setStatus({ type: "saved", message: "Published! Live quiz is updated immediately." });
      setTimeout(() => setStatus({ type: "idle", message: "" }), 3500);
    } catch (err) {
      setStatus({
        type: "error",
        message: err.message?.includes("Invalid Editor PIN")
          ? "Wrong Editor PIN."
          : `Failed to save: ${err.message}`,
      });
    }
  };

  if (!remoteQuiz) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 font-bold gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span>Loading live editor...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Sticky Top Action Bar */}
        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-slate-800 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-4 sticky top-3 z-30">
          <div>
            <a
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>View Live Midwife Quiz</span>
            </a>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              Live Quiz Editor
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Editor PIN"
                className="w-32 pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-extrabold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="button"
              disabled={status.type === "saving"}
              onClick={handlePublish}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition"
            >
              {status.type === "saving" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Publish Live</span>
            </button>
          </div>
        </div>

        {status.message && (
          <div
            className={`mb-5 px-4 py-3 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center gap-2 ${
              status.type === "error"
                ? "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30"
                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
            }`}
          >
            {status.type === "saved" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{status.message}</span>
          </div>
        )}

        {/* Quiz Header Settings */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                Quiz Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                Optional Google Sheets Webhook URL
              </label>
              <input
                type="text"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
              Subtitle / Midwife Instructions
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-medium"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={randomizeSides}
              onChange={(e) => setRandomizeSides(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600"
            />
            <span>Randomize left/right card placement for midwives</span>
          </label>
        </div>

        {/* Question Cards */}
        <div className="space-y-5">
          {questions.map((item, idx) => (
            <div
              key={item.id}
              className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Question {idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveQuestion(idx, -1)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === questions.length - 1}
                    onClick={() => moveQuestion(idx, 1)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeQuestion(idx)}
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
                  placeholder="Question title"
                  className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-extrabold"
                />
                <input
                  type="text"
                  value={item.prompt}
                  onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                  placeholder="Prompt shown to midwives"
                  className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: "optionA", heading: "Branch A" },
                  { key: "optionB", heading: "Branch B" },
                ].map(({ key, heading }) => {
                  const side = item[key];
                  const cellKey = `${idx}-${key}`;
                  const isUploading = uploadingKey === cellKey;
                  const isDragging = dragKey === cellKey;

                  return (
                    <div
                      key={key}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragKey(cellKey);
                      }}
                      onDragLeave={() => setDragKey(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragKey(null);
                        handleImageUpload(idx, key, e.dataTransfer.files?.[0]);
                      }}
                      className={`p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border transition space-y-3 ${
                        isDragging
                          ? "border-indigo-500 ring-2 ring-indigo-500/30"
                          : "border-slate-200/80 dark:border-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          {heading}
                        </span>
                        {side.imageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              updateSide(idx, key, { imageUrl: "", storageId: undefined })
                            }
                            className="text-[11px] font-bold text-rose-500 hover:underline inline-flex items-center gap-0.5"
                          >
                            <X className="w-3 h-3" />
                            <span>Remove photo</span>
                          </button>
                        )}
                      </div>

                      <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-3 text-center cursor-pointer hover:border-indigo-500 transition bg-white/80 dark:bg-slate-900/70">
                        {side.imageUrl && (
                          <img
                            src={side.imageUrl}
                            alt={side.label || heading}
                            className="w-full h-32 object-contain rounded-lg mb-2 bg-slate-100 dark:bg-slate-950"
                          />
                        )}
                        {isUploading ? (
                          <div className="py-2 text-xs font-bold text-indigo-600 flex items-center justify-center gap-1.5">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Uploading to cloud...</span>
                          </div>
                        ) : (
                          <>
                            <Upload className="w-4 h-4 mx-auto mb-1 text-slate-400" />
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                              Drop screenshot here or click to upload
                            </span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleImageUpload(idx, key, e.target.files?.[0])
                          }
                        />
                      </label>

                      <input
                        type="text"
                        value={side.label}
                        onChange={(e) => updateSide(idx, key, { label: e.target.value })}
                        placeholder="Option label shown to midwives"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-extrabold"
                      />

                      <div className="flex items-center gap-1.5">
                        <GitBranch className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <input
                          type="text"
                          value={side.branch}
                          onChange={(e) =>
                            updateSide(idx, key, { branch: e.target.value })
                          }
                          placeholder="ab/github-branch-name"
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
          <span>Add Question</span>
        </button>
      </div>
    </div>
  );
}