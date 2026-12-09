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
  Link2,
  BarChart3,
  Edit3,
  FolderPlus,
  ChevronRight,
  Tag,
} from "lucide-react";

const DEFAULT_REASON_CHIPS = [
  "Clearer clinical wording",
  "Faster to scan mid-birth",
  "Easier one-handed tap",
  "Less visual clutter",
];

export function LiveEditor() {
  const quizList = useQuery(api.quiz.listQuizzes);

  const [selectedSlug, setSelectedSlug] = useState(null);
  const [activeTab, setActiveTab] = useState("edit"); // "edit" | "results"

  const remoteQuiz = useQuery(
    api.quiz.getQuiz,
    selectedSlug ? { slug: selectedSlug } : "skip"
  );
  const responses = useQuery(
    api.quiz.getResponses,
    selectedSlug ? { quizSlug: selectedSlug } : "skip"
  );

  const saveQuiz = useMutation(api.quiz.saveQuiz);
  const deleteQuiz = useMutation(api.quiz.deleteQuiz);
  const generateUploadUrl = useMutation(api.quiz.generateUploadUrl);

  const [pin, setPin] = useState(() => sessionStorage.getItem("ab_editor_pin") || "");
  const [slugInput, setSlugInput] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [randomizeSides, setRandomizeSides] = useState(true);
  const [requireName, setRequireName] = useState(false);
  const [reasonChips, setReasonChips] = useState(DEFAULT_REASON_CHIPS);
  const [newChipText, setNewChipText] = useState("");
  const [questions, setQuestions] = useState([]);
  const [hydratedSlug, setHydratedSlug] = useState(null);

  const [uploadingKey, setUploadingKey] = useState(null);
  const [dragKey, setDragKey] = useState(null);
  const [copiedSlug, setCopiedSlug] = useState(null);
  const [status, setStatus] = useState({ type: "idle", message: "" });

  useEffect(() => {
    if (selectedSlug && remoteQuiz && hydratedSlug !== selectedSlug) {
      setSlugInput(remoteQuiz.slug || selectedSlug);
      setTitle(remoteQuiz.title);
      setSubtitle(remoteQuiz.subtitle);
      setRandomizeSides(remoteQuiz.randomizeSides);
      setRequireName(Boolean(remoteQuiz.requireName));
      setReasonChips(
        remoteQuiz.reasonChips?.length ? remoteQuiz.reasonChips : DEFAULT_REASON_CHIPS
      );
      setQuestions(remoteQuiz.questions || []);
      setHydratedSlug(selectedSlug);
    }
  }, [remoteQuiz, selectedSlug, hydratedSlug]);

  const openQuizEditor = (slug, tab = "edit") => {
    setHydratedSlug(null);
    setSelectedSlug(slug);
    setActiveTab(tab);
    setNewChipText("");
    setStatus({ type: "idle", message: "" });
  };

  const openNewQuiz = () => {
    const newSlug = `quiz-${Date.now().toString().slice(-4)}`;
    setSelectedSlug(newSlug);
    setHydratedSlug(newSlug);
    setSlugInput(newSlug);
    setTitle("New BirthTimer Comparison");
    setSubtitle("Tap the option that feels clearer and faster in a live birth room.");
    setRandomizeSides(true);
    setRequireName(false);
    setReasonChips([...DEFAULT_REASON_CHIPS]);
    setNewChipText("");
    setQuestions([]);
    setActiveTab("edit");
    setStatus({
      type: "idle",
      message: "New quiz draft ready—add questions and click Publish Live.",
    });
  };

  const addReasonChip = () => {
    const trimmed = newChipText.trim();
    if (!trimmed) return;
    if (!reasonChips.includes(trimmed)) {
      setReasonChips((prev) => [...prev, trimmed]);
    }
    setNewChipText("");
  };

  const updateReasonChip = (index, value) => {
    setReasonChips((prev) => prev.map((chip, i) => (i === index ? value : chip)));
  };

  const removeReasonChip = (index) => {
    setReasonChips((prev) => prev.filter((_, i) => i !== index));
  };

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

    setStatus({ type: "saving", message: "Publishing quiz..." });
    try {
      sessionStorage.setItem("ab_editor_pin", pin.trim());

      const pendingChip = newChipText.trim();
      const finalChips = (
        pendingChip ? [...reasonChips, pendingChip] : reasonChips
      )
        .map((c) => c.trim())
        .filter(Boolean);

      if (pendingChip) {
        setReasonChips(finalChips);
        setNewChipText("");
      }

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

      const savedSlug = await saveQuiz({
        editorPin: pin.trim(),
        slug: slugInput || selectedSlug || "quiz",
        title,
        subtitle,
        randomizeSides,
        requireName,
        reasonChips: finalChips,
        questions: cleanQuestions,
      });

      setSelectedSlug(savedSlug);
      setSlugInput(savedSlug);
      setHydratedSlug(savedSlug);
      setStatus({
        type: "saved",
        message: `Published "${savedSlug}"! Live quiz is updated immediately.`,
      });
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

  const handleDeleteQuiz = async (slugToDelete) => {
    if (!pin.trim()) {
      setStatus({ type: "error", message: "Enter your Editor PIN to delete a quiz." });
      return;
    }
    if (!window.confirm(`Delete quiz "${slugToDelete}"? Saved responses remain in Convex.`)) {
      return;
    }
    try {
      sessionStorage.setItem("ab_editor_pin", pin.trim());
      await deleteQuiz({ editorPin: pin.trim(), slug: slugToDelete });
      if (selectedSlug === slugToDelete) {
        setSelectedSlug(null);
      }
      setStatus({ type: "saved", message: `Deleted quiz "${slugToDelete}".` });
    } catch (err) {
      setStatus({
        type: "error",
        message: err.message?.includes("Invalid Editor PIN")
          ? "Wrong Editor PIN."
          : `Failed to delete: ${err.message}`,
      });
    }
  };

  const getQuizUrl = (slug) =>
    `${window.location.origin}/?quiz=${encodeURIComponent(slug)}`;

  const copyQuizUrl = async (slug) => {
    await navigator.clipboard.writeText(getQuizUrl(slug));
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Top Bar */}
        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-slate-200/90 dark:border-slate-800 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-4 sticky top-3 z-30">
          <div>
            {selectedSlug ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedSlug(null);
                  setStatus({ type: "idle", message: "" });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Quizzes</span>
              </button>
            ) : (
              <a
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quiz Home</span>
              </a>
            )}
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              {selectedSlug ? title || selectedSlug : "Quiz Manager"}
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

            {selectedSlug ? (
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
            ) : (
              <button
                type="button"
                onClick={openNewQuiz}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition"
              >
                <FolderPlus className="w-4 h-4" />
                <span>New Quiz</span>
              </button>
            )}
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

        {!selectedSlug ? (
          <div className="space-y-4">
            {quizList === undefined ? (
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center gap-2 text-sm font-bold text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading quizzes...</span>
              </div>
            ) : quizList.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200/80 dark:border-slate-800 text-center space-y-3">
                <p className="text-sm font-bold text-slate-600 dark:text-slate-400">
                  No quizzes created yet. Click <strong>New Quiz</strong> to start your first one.
                </p>
              </div>
            ) : (
              quizList.map((q) => (
                <div
                  key={q._id}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() => openQuizEditor(q.slug, "edit")}
                    className="text-left flex-1 min-w-[220px] group"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                        {q.title || q.slug}
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition" />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <code className="font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-indigo-600 dark:text-indigo-400 font-bold">
                        ?quiz={q.slug}
                      </code>
                      <span className="font-bold">
                        {q.questionCount} {q.questionCount === 1 ? "question" : "questions"}
                      </span>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyQuizUrl(q.slug)}
                      className="px-3 py-2 rounded-xl text-xs font-extrabold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 transition"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>{copiedSlug === q.slug ? "Copied!" : "Copy Link"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openQuizEditor(q.slug, "results")}
                      className="px-3 py-2 rounded-xl text-xs font-extrabold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 transition"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>Responses</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openQuizEditor(q.slug, "edit")}
                      className="px-3 py-2 rounded-xl text-xs font-extrabold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 inline-flex items-center gap-1.5 transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteQuiz(q.slug)}
                      title="Delete quiz"
                      className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("edit")}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition ${
                    activeTab === "edit"
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Edit Questions ({questions.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("results")}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition ${
                    activeTab === "results"
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>Saved Responses ({responses?.length || 0})</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyQuizUrl(slugInput || selectedSlug)}
                  className="px-3 py-2 rounded-xl text-xs font-extrabold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5 transition"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>
                    {copiedSlug === (slugInput || selectedSlug)
                      ? "Share Link Copied!"
                      : "Copy Quiz Link"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteQuiz(selectedSlug)}
                  className="px-3 py-2 rounded-xl text-xs font-extrabold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 inline-flex items-center gap-1.5 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Quiz</span>
                </button>
              </div>
            </div>

            {activeTab === "results" ? (
              <div className="space-y-5">
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    Vote Tally by Question & GitHub Branch
                  </h2>

                  {questions.map((q) => {
                    const qAnswers = (responses || [])
                      .map((r) => r.answers.find((a) => a.questionId === q.id))
                      .filter(Boolean);
                    const countA = qAnswers.filter((a) => a.selectedSide === "A").length;
                    const countB = qAnswers.filter((a) => a.selectedSide === "B").length;

                    return (
                      <div
                        key={q.id}
                        className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-2"
                      >
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {q.title}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div>
                              <div className="font-bold">{q.optionA.label}</div>
                              <div className="font-mono text-indigo-600 dark:text-indigo-400">
                                {q.optionA.branch}
                              </div>
                            </div>
                            <span className="text-base font-black px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                              {countA}
                            </span>
                          </div>

                          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div>
                              <div className="font-bold">{q.optionB.label}</div>
                              <div className="font-mono text-indigo-600 dark:text-indigo-400">
                                {q.optionB.branch}
                              </div>
                            </div>
                            <span className="text-base font-black px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                              {countB}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-3">
                  {(responses || []).length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/80 dark:border-slate-800 text-center text-sm font-bold text-slate-500">
                      No saved responses for "{selectedSlug}" yet.
                    </div>
                  ) : (
                    (responses || []).map((resp) => (
                      <div
                        key={resp._id}
                        className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black text-slate-900 dark:text-white">
                            {resp.midwife}
                          </span>
                          <span className="text-xs font-bold text-slate-400">
                            {new Date(resp.submittedAt).toLocaleString()}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {resp.answers.map((a, i) => (
                            <div
                              key={i}
                              className="text-xs p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-extrabold text-slate-700 dark:text-slate-300">
                                  {a.questionTitle}: {a.selectedLabel}
                                </span>
                                {a.winningBranch && (
                                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-bold">
                                    {a.winningBranch}
                                  </span>
                                )}
                              </div>
                              {a.reasons.length > 0 && (
                                <div className="text-slate-500 mt-1">
                                  Why: {a.reasons.join(", ")}
                                </div>
                              )}
                              {a.note && (
                                <div className="text-slate-700 dark:text-slate-300 mt-1 italic">
                                  "{a.note}"
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <>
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
                        URL Slug (e.g., dec-release, apgar-v2)
                      </label>
                      <input
                        type="text"
                        value={slugInput}
                        onChange={(e) => setSlugInput(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                      Subtitle / Instructions
                    </label>
                    <input
                      type="text"
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-medium"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                        <Tag className="w-3.5 h-3.5" />
                        <span>"Why this one?" Follow-Up Options</span>
                      </label>
                      <span className="text-[11px] text-slate-400">
                        Shown after picking an option
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {reasonChips.map((chip, idx) => (
                        <div
                          key={idx}
                          className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700"
                        >
                          <input
                            type="text"
                            value={chip}
                            onChange={(e) => updateReasonChip(idx, e.target.value)}
                            aria-label={`Reason option ${idx + 1}`}
                            className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none w-36 sm:w-44"
                          />
                          <button
                            type="button"
                            onClick={() => removeReasonChip(idx)}
                            title="Remove reason option"
                            className="p-0.5 rounded-full text-slate-400 hover:text-rose-500 transition"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 max-w-md">
                      <input
                        type="text"
                        value={newChipText}
                        onChange={(e) => setNewChipText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addReasonChip();
                          }
                        }}
                        placeholder="Add a new reason option..."
                        className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={addReasonChip}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-extrabold inline-flex items-center gap-1 hover:opacity-90 transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!requireName}
                        onChange={(e) => setRequireName(!e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Make midwife name optional</span>
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={randomizeSides}
                        onChange={(e) => setRandomizeSides(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Randomize left/right card order</span>
                    </label>
                  </div>
                </div>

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
                                      updateSide(idx, key, {
                                        imageUrl: "",
                                        storageId: undefined,
                                      })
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
                                onChange={(e) =>
                                  updateSide(idx, key, { label: e.target.value })
                                }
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
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}