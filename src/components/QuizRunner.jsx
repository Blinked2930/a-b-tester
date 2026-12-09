import React, { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import {
  Check,
  Copy,
  Download,
  ZoomIn,
  X,
  Send,
  RotateCcw,
  GitBranch,
  Sparkles,
  Loader2,
} from "lucide-react";

function OptionMedia({ src, alt, onZoom }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;

  return (
    <div className="relative group w-full aspect-[16/10] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className="w-full h-full object-contain p-1.5"
      />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onZoom(src, alt);
        }}
        className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 rounded-lg bg-slate-900/85 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 backdrop-blur-sm shadow-sm transition"
      >
        <ZoomIn className="w-3.5 h-3.5 shrink-0" />
        <span>Inspect</span>
      </button>
    </div>
  );
}

export function QuizRunner() {
  const quiz = useQuery(api.quiz.getQuiz, { slug: "default" });

  const params = new URLSearchParams(window.location.search);
  const prefilledName = params.get("midwife") || "";

  const [midwifeName, setMidwifeName] = useState(prefilledName);
  const [answers, setAnswers] = useState({});
  const [zoomed, setZoomed] = useState(null);
  const [copied, setCopied] = useState(false);
  const [submitState, setSubmitState] = useState("idle");

  const questions = quiz?.questions || [];

  const preparedQuestions = useMemo(() => {
    return questions.map((q) => {
      const flip = quiz?.randomizeSides ? Math.random() < 0.5 : false;
      const cards = flip
        ? [
            { key: "B", displayLabel: "Choice A", ...q.optionB },
            { key: "A", displayLabel: "Choice B", ...q.optionA },
          ]
        : [
            { key: "A", displayLabel: "Choice A", ...q.optionA },
            { key: "B", displayLabel: "Choice B", ...q.optionB },
          ];
      return { ...q, cards };
    });
  }, [questions, quiz?.randomizeSides]);

  if (!quiz) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 font-bold gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span>Loading comparison quiz...</span>
      </div>
    );
  }

  const selectChoice = (qId, choiceKey) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: {
        choice: choiceKey,
        reasons: prev[qId]?.reasons || [],
        note: prev[qId]?.note || "",
      },
    }));
  };

  const toggleReason = (qId, reason) => {
    setAnswers((prev) => {
      const current = prev[qId] || { choice: null, reasons: [], note: "" };
      const exists = current.reasons.includes(reason);
      return {
        ...prev,
        [qId]: {
          ...current,
          reasons: exists
            ? current.reasons.filter((r) => r !== reason)
            : [...current.reasons, reason],
        },
      };
    });
  };

  const setNote = (qId, note) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: {
        choice: prev[qId]?.choice || null,
        reasons: prev[qId]?.reasons || [],
        note,
      },
    }));
  };

  const answeredCount = questions.filter((q) => answers[q.id]?.choice).length;
  const progressPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;
  const allAnswered = answeredCount === questions.length && questions.length > 0;

  const buildPayload = () => ({
    quizTitle: quiz.title,
    submittedAt: new Date().toISOString(),
    midwife: midwifeName.trim() || "Anonymous",
    responses: questions.map((q) => {
      const entry = answers[q.id] || {};
      const selectedOption =
        entry.choice === "A"
          ? q.optionA
          : entry.choice === "B"
          ? q.optionB
          : null;
      return {
        questionId: q.id,
        questionTitle: q.title,
        selectedSide: entry.choice || "UNANSWERED",
        selectedLabel: selectedOption ? selectedOption.label : "No preference",
        winningBranch: selectedOption ? selectedOption.branch : null,
        reasons: entry.reasons || [],
        note: entry.note?.trim() || "",
      };
    }),
  });

  const formatPlainSummary = () => {
    const data = buildPayload();
    const lines = [
      `${data.quizTitle}`,
      `Midwife: ${data.midwife}`,
      `Date: ${new Date(data.submittedAt).toLocaleString()}`,
      "",
    ];
    data.responses.forEach((r, idx) => {
      lines.push(`${idx + 1}. ${r.questionTitle}`);
      lines.push(`   Winner: ${r.selectedLabel} (${r.winningBranch || "none"})`);
      if (r.reasons.length) lines.push(`   Why: ${r.reasons.join(", ")}`);
      if (r.note) lines.push(`   Note: ${r.note}`);
      lines.push("");
    });
    return lines.join("\n");
  };

  const handleCopySummary = async () => {
    await navigator.clipboard.writeText(formatPlainSummary());
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(buildPayload(), null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `birthtimer-ab-${(midwifeName || "midwife")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleWebhookSubmit = async () => {
    if (!quiz.webhookUrl) return;
    setSubmitState("sending");
    try {
      await fetch(quiz.webhookUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      setSubmitState("sent");
    } catch {
      setSubmitState("error");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/80 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <header className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800 shadow-sm mb-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold tracking-wide uppercase bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-500/25">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>BirthTimer Beta A/B Check</span>
            </span>
            <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
              {answeredCount} of {questions.length} completed
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
            {quiz.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
            {quiz.subtitle}
          </p>

          <div className="mt-5 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
            <label
              htmlFor="midwife-name"
              className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
            >
              Midwife Name or Initials (Optional)
            </label>
            <input
              id="midwife-name"
              type="text"
              value={midwifeName}
              onChange={(e) => setMidwifeName(e.target.value)}
              placeholder="e.g., Elena R. or CNM #4"
              className="w-full sm:max-w-sm px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </header>

        {questions.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200/80 dark:border-slate-800 text-center">
            <p className="text-sm font-bold text-slate-600 dark:text-slate-400">
              No questions have been published yet. Open{" "}
              <a
                href="/?editor=1"
                className="text-indigo-600 dark:text-indigo-400 underline"
              >
                /?editor=1
              </a>{" "}
              to add your first comparison.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {preparedQuestions.map((q, index) => {
              const current = answers[q.id] || { choice: null, reasons: [], note: "" };

              return (
                <section
                  key={q.id}
                  className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-200/80 dark:border-slate-800 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4 mb-5">
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1">
                        Comparison {index + 1}
                      </div>
                      <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                        {q.title}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                        {q.prompt}
                      </p>
                    </div>

                    {current.choice && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        <span>Picked</span>
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {q.cards.map((card) => {
                      const isSelected = current.choice === card.key;
                      return (
                        <button
                          key={card.key}
                          type="button"
                          onClick={() => selectChoice(q.id, card.key)}
                          className={`text-left rounded-2xl p-4 border-2 transition-all flex flex-col justify-between gap-3.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                            isSelected
                              ? "border-indigo-600 bg-indigo-50/60 dark:bg-indigo-500/10 shadow-sm"
                              : "border-slate-200/90 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/50 hover:border-indigo-300 dark:hover:border-slate-700"
                          }`}
                        >
                          <div className="space-y-3 w-full">
                            <OptionMedia
                              src={card.imageUrl}
                              alt={card.label}
                              onZoom={(src, alt) => setZoomed({ src, alt })}
                            />
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                                {card.displayLabel}
                              </span>
                              <span
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition ${
                                  isSelected
                                    ? "border-indigo-600 bg-indigo-600"
                                    : "border-slate-300 dark:border-slate-600"
                                }`}
                              >
                                {isSelected && (
                                  <Check className="w-3 h-3 text-white" strokeWidth={3} />
                                )}
                              </span>
                            </div>
                            <div className="text-sm sm:text-[15px] font-extrabold text-slate-900 dark:text-white leading-snug">
                              {card.label}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {current.choice && (
                    <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 space-y-3.5">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Why this one? (Optional)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(quiz.reasonChips || []).map((chip) => {
                          const active = current.reasons.includes(chip);
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => toggleReason(q.id, chip)}
                              className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                                active
                                  ? "bg-indigo-600 text-white shadow-xs"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                              }`}
                            >
                              {chip}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="text"
                        value={current.note}
                        onChange={(e) => setNote(q.id, e.target.value)}
                        placeholder="Optional note or birth-room detail..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        <footer className="mt-7 bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                {allAnswered ? "Ready to share your picks" : "Summary & export"}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                Copy a clean text summary to send back, or download the JSON record.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAnswers({})}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="mb-5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
              <span>Mapped GitHub Branches</span>
            </div>
            {buildPayload().responses.map((r) => (
              <div
                key={r.questionId}
                className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm"
              >
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  {r.questionTitle}
                </span>
                <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold">
                  {r.winningBranch || "Pending selection"}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            {quiz.webhookUrl && (
              <button
                type="button"
                disabled={submitState === "sending" || submitState === "sent"}
                onClick={handleWebhookSubmit}
                className="flex-1 min-w-[170px] py-3 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 transition"
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>
                  {submitState === "sending"
                    ? "Sending..."
                    : submitState === "sent"
                    ? "Sent!"
                    : "Submit Responses"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopySummary}
              className="flex-1 min-w-[170px] py-3 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition"
            >
              <Copy className="w-4 h-4 shrink-0" />
              <span>{copied ? "Copied!" : "Copy Summary"}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-extrabold text-sm inline-flex items-center justify-center gap-2 transition"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>JSON</span>
            </button>
          </div>
        </footer>
      </div>

      {zoomed && (
        <div
          onClick={() => setZoomed(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full bg-white dark:bg-slate-900 rounded-2xl p-4 shadow-2xl border border-slate-200 dark:border-slate-800"
          >
            <div className="flex items-center justify-between gap-3 pb-3">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {zoomed.alt}
              </span>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={zoomed.src}
              alt={zoomed.alt}
              className="w-full max-h-[78vh] object-contain rounded-xl bg-slate-100 dark:bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
}