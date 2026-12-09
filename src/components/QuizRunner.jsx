import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  ZoomIn,
  X,
  Send,
  RotateCcw,
  GitBranch,
  ImageOff,
} from "lucide-react";
import { QUIZ_META, QUIZ_QUESTIONS } from "../quizConfig";

function ImagePreview({ src, alt, onZoom }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full aspect-[4/3] rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center p-4 text-center text-slate-400">
        <ImageOff className="w-7 h-7 mb-2 opacity-70" />
        <span className="text-xs font-bold">Missing image</span>
        <span className="text-[11px] font-mono mt-0.5 break-all">{src || "No path set"}</span>
      </div>
    );
  }

  return (
    <div className="relative group w-full aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onZoom(src, alt);
        }}
        className="absolute bottom-2.5 right-2.5 px-2.5 py-1.5 rounded-lg bg-slate-900/80 text-white text-xs font-bold flex items-center gap-1.5 backdrop-blur-sm hover:bg-slate-900 transition"
      >
        <ZoomIn className="w-3.5 h-3.5" />
        Zoom
      </button>
    </div>
  );
}

export function QuizRunner() {
  const params = new URLSearchParams(window.location.search);
  const prefilledName = params.get("midwife") || "";

  const [midwifeName, setMidwifeName] = useState(prefilledName);
  const [answers, setAnswers] = useState({});
  const [zoomed, setZoomed] = useState(null);
  const [copied, setCopied] = useState(false);
  const [submitState, setSubmitState] = useState("idle"); // idle | sending | sent | error

  // Determine card order once per session so left/right positions stay stable while voting
  const preparedQuestions = useMemo(() => {
    return QUIZ_QUESTIONS.map((q) => {
      const flip = QUIZ_META.randomizeSides ? Math.random() < 0.5 : false;
      const cards = flip
        ? [
            { key: "B", displayLetter: "Option 1", ...q.optionB },
            { key: "A", displayLetter: "Option 2", ...q.optionA },
          ]
        : [
            { key: "A", displayLetter: "Option 1", ...q.optionA },
            { key: "B", displayLetter: "Option 2", ...q.optionB },
          ];
      return { ...q, cards };
    });
  }, []);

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

  const answeredCount = QUIZ_QUESTIONS.filter((q) => answers[q.id]?.choice).length;
  const allAnswered = answeredCount === QUIZ_QUESTIONS.length && QUIZ_QUESTIONS.length > 0;

  const buildPayload = () => {
    return {
      quizTitle: QUIZ_META.title,
      submittedAt: new Date().toISOString(),
      midwife: midwifeName.trim() || "Anonymous",
      responses: QUIZ_QUESTIONS.map((q) => {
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
    };
  };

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
    if (!QUIZ_META.webhookUrl) return;
    setSubmitState("sending");
    try {
      await fetch(QUIZ_META.webhookUrl, {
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
    <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12">
      {/* Header */}
      <header className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-extrabold uppercase tracking-wider mb-3">
          BirthTimer Beta Feedback
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          {QUIZ_META.title}
        </h1>
        <p className="text-slate-600 dark:text-slate-400 mt-2 text-sm sm:text-base font-medium">
          {QUIZ_META.subtitle}
        </p>

        <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex-1">
            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-1">
              Your Name or Initials (Optional)
            </label>
            <input
              type="text"
              value={midwifeName}
              onChange={(e) => setMidwifeName(e.target.value)}
              placeholder="e.g., Sarah M."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="text-xs font-extrabold text-slate-500 dark:text-slate-400 sm:text-right">
            Progress:{" "}
            <span className="text-indigo-600 dark:text-indigo-400">
              {answeredCount} / {QUIZ_QUESTIONS.length}
            </span>
          </div>
        </div>
      </header>

      {/* Questions */}
      <div className="space-y-8">
        {preparedQuestions.map((q, index) => {
          const current = answers[q.id] || { choice: null, reasons: [], note: "" };

          return (
            <section
              key={q.id}
              className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Question {index + 1}
                  </span>
                  <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5">
                    {q.title}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
                    {q.prompt}
                  </p>
                </div>
                {current.choice && (
                  <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-1" />
                )}
              </div>

              {/* Side-by-side Option Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {q.cards.map((card) => {
                  const isSelected = current.choice === card.key;
                  return (
                    <div
                      key={card.key}
                      role="button"
                      tabIndex={0}
                      onClick={() => selectChoice(q.id, card.key)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          selectChoice(q.id, card.key);
                        }
                      }}
                      className={`text-left rounded-2xl p-3.5 border-2 transition-all cursor-pointer flex flex-col gap-3 ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-50/50 dark:bg-indigo-500/10 shadow-md shadow-indigo-500/10"
                          : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      <ImagePreview
                        src={card.image}
                        alt={card.label}
                        onZoom={(src, alt) => setZoomed({ src, alt })}
                      />
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div>
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                            {card.displayLetter}
                          </div>
                          <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {card.label}
                          </div>
                        </div>
                        <div
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-300 dark:border-slate-600"
                          }`}
                        >
                          {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-white" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Follow-Up Chips & Optional Note */}
              {current.choice && (
                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    What made this one better? (Optional)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {QUIZ_META.reasonChips.map((chip) => {
                      const active = current.reasons.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => toggleReason(q.id, chip)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                            active
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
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
                    placeholder="Any quick note or edge case? (Optional)"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Results & Submission Footer */}
      <footer className="mt-8 bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              {allAnswered ? "All set! Send back your picks" : "Wrap up & share results"}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
              Copy the summary to text/email back, or download the JSON file.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAnswers({})}
            className="self-start sm:self-auto px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        {/* Branch Mapping Preview */}
        <div className="mb-5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5" />
            Selected Branch Summary
          </div>
          {buildPayload().responses.map((r) => (
            <div
              key={r.questionId}
              className="flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className="font-bold text-slate-700 dark:text-slate-300">
                {r.questionTitle}:
              </span>
              <span className="font-mono px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-bold">
                {r.winningBranch || "Not selected"}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          {QUIZ_META.webhookUrl && (
            <button
              type="button"
              disabled={submitState === "sending" || submitState === "sent"}
              onClick={handleWebhookSubmit}
              className="flex-1 min-w-[180px] py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm transition"
            >
              <Send className="w-4 h-4" />
              {submitState === "sending"
                ? "Sending..."
                : submitState === "sent"
                ? "Sent! Thank you"
                : "Submit Directly"}
            </button>
          )}

          <button
            type="button"
            onClick={handleCopySummary}
            className="flex-1 min-w-[180px] py-3.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm transition"
          >
            <Copy className="w-4 h-4" />
            {copied ? "Copied to Clipboard!" : "Copy Summary"}
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="py-3.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-extrabold text-sm flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            JSON
          </button>
        </div>
      </footer>

      {/* Zoom Lightbox */}
      {zoomed && (
        <div
          onClick={() => setZoomed(null)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-white dark:bg-slate-900 rounded-2xl p-3 shadow-2xl"
          >
            <div className="flex items-center justify-between px-2 pb-2">
              <span className="text-sm font-extrabold text-slate-800 dark:text-slate-200">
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
              className="w-full max-h-[80vh] object-contain rounded-xl bg-slate-100 dark:bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
}