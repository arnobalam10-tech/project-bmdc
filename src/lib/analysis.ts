// How performance analysis is counted and grouped.
//
// Counting: in MCQs, not statements. One MCQ has 4 True/False statements,
// so each correct statement is worth a quarter of an MCQ (2 of 4 right = 0.5).

export const STATEMENTS_PER_MCQ = 4;

/** "MCQ" for exactly one or less, "MCQs" above that. */
export const mcqWord = (n: number) => (n > 1 ? "MCQs" : "MCQ");

/** 1.25, 2, 0.5: at most two decimals, no trailing zeros. */
export const fmtMcq = (n: number) => String(Math.round(n * 100) / 100);

const SEPARATE_SURGERY = new Set(["Eye", "Ear", "Nose", "Throat"]);

/**
 * Only Medicine is split by system. Eye, Ear, Nose and Throat stand on their own,
 * the rest of surgery is one "Surgery" row, and every other subject is one row.
 */
export function analysisGroup(subject: string | null | undefined, chapter: string | null | undefined): string {
  const s = subject ?? "Other";
  if (s === "Medicine") return chapter ?? s;
  if (s.includes("Surgery")) return chapter && SEPARATE_SURGERY.has(chapter) ? chapter : "Surgery";
  return s;
}
