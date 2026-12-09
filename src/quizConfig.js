export const QUIZ_META = {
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
};

/**
 * Helper so you can add questions fast in code:
 * q("Title", "Prompt",
 *   ["Label A", "ab/branch-a", "q1-a.png"],
 *   ["Label B", "ab/branch-b", "q1-b.png"]
 * )
 * Image paths automatically resolve to /images/<filename> (or keep full /images/... path).
 */
const imgPath = (img) => {
  if (!img) return "";
  return img.startsWith("/") || img.startsWith("http") || img.startsWith("data:")
    ? img
    : `/images/${img}`;
};

export function q(id, title, prompt, [labelA, branchA, imgA = ""], [labelB, branchB, imgB = ""]) {
  return {
    id,
    title,
    prompt,
    optionA: { label: labelA, branch: branchA, image: imgPath(imgA) },
    optionB: { label: labelB, branch: branchB, image: imgPath(imgB) },
  };
}

export const QUIZ_QUESTIONS = [
  q(
    "q1",
    "APGAR Parameter Wording",
    "Which label format is easier to read quickly during scoring?",
    ["Slash Format (Grimace / Reflex Stimulation)", "ab/apgar-slash-labels", "q1-a.png"],
    ["Clinical Only (Reflex Stimulation)", "ab/apgar-clinical-only", "q1-b.png"]
  ),
  q(
    "q2",
    "Pill Reset Confirmation",
    "When tapping an active milestone pill to reset it, which popup feels safest?",
    ["Two-Step: Blank vs. Current Time", "ab/pill-reset-two-step", "q2-a.png"],
    ["Single Card with Custom Time Input", "ab/pill-reset-inline-time", "q2-b.png"]
  ),
];