export const QUIZ_META = {
  title: "BirthTimer Beta — Quick UI & Wording Check",
  subtitle:
    "Tap the option that feels clearer and faster in a live birth room. Takes under 2 minutes.",
  randomizeSides: true, // Prevents left-side bias while still tracking exact GitHub branches
  webhookUrl: "", // Optional: paste a Google Apps Script web app URL to auto-log rows to Google Sheets
  reasonChips: [
    "Clearer clinical wording",
    "Faster to scan mid-birth",
    "Easier one-handed tap",
    "Less visual clutter",
  ],
};

export const QUIZ_QUESTIONS = [
  {
    id: "q1",
    title: "APGAR Parameter Wording",
    prompt: "Which label format is easier to read quickly during scoring?",
    optionA: {
      label: "Slash Format (Grimace / Reflex Stimulation)",
      branch: "ab/apgar-slash-labels",
      image: "/images/q1-a.png",
    },
    optionB: {
      label: "Clinical Only (Reflex Stimulation)",
      branch: "ab/apgar-clinical-only",
      image: "/images/q1-b.png",
    },
  },
  {
    id: "q2",
    title: "Pill Reset Confirmation",
    prompt: "When tapping an active milestone pill to reset it, which popup feels safest?",
    optionA: {
      label: "Two-Step: Blank vs. Current Time",
      branch: "ab/pill-reset-two-step",
      image: "/images/q2-a.png",
    },
    optionB: {
      label: "Single Card with Custom Time Input",
      branch: "ab/pill-reset-inline-time",
      image: "/images/q2-b.png",
    },
  },
];