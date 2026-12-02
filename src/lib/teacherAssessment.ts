export type AssessmentKey =
  | "conceptUnderstanding"
  | "activeParticipation"
  | "taskCompletion"
  | "learningProgress"
  | "overallSatisfaction";

export type AssessmentRatings = Record<AssessmentKey, number | null>;

export const ASSESSMENT_QUESTIONS: ReadonlyArray<{
  key: AssessmentKey;
  shortLabel: string;
  label: string;
  question: string;
}> = [
  {
    key: "conceptUnderstanding",
    shortLabel: "Concept",
    label: "Concept Understanding",
    question: "How well did the student understand today's topic?",
  },
  {
    key: "activeParticipation",
    shortLabel: "Participation",
    label: "Active Participation",
    question: "How actively did the student participate in the class?",
  },
  {
    key: "taskCompletion",
    shortLabel: "Tasks",
    label: "Task Completion",
    question: "How effectively did the student complete the assigned activities?",
  },
  {
    key: "learningProgress",
    shortLabel: "Progress",
    label: "Learning Progress",
    question: "How much improvement did the student demonstrate compared with their previous classes?",
  },
  {
    key: "overallSatisfaction",
    shortLabel: "Overall",
    label: "Overall Satisfaction",
    question: "How satisfied are you with this student's overall performance in today's class?",
  },
];

export const RATING_SCALE: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: "Not demonstrated" },
  { value: 1, label: "Very poor" },
  { value: 2, label: "Below expectations" },
  { value: 3, label: "Satisfactory" },
  { value: 4, label: "Good" },
  { value: 5, label: "Excellent" },
];

export function getRatingLabel(value: number | null | undefined): string {
  if (value === null || value === undefined) return "Not rated";
  return RATING_SCALE.find((r) => r.value === value)?.label ?? String(value);
}

export function createEmptyRatings(): AssessmentRatings {
  return {
    conceptUnderstanding: null,
    activeParticipation: null,
    taskCompletion: null,
    learningProgress: null,
    overallSatisfaction: null,
  };
}

export function isValidRatingValue(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 5;
}

export function hasAnyRatingValue(ratings: Partial<AssessmentRatings>): boolean {
  return ASSESSMENT_QUESTIONS.some(
    (q) => ratings[q.key] !== null && ratings[q.key] !== undefined
  );
}

export function hasAllRatingsValid(ratings: Partial<AssessmentRatings>): boolean {
  return ASSESSMENT_QUESTIONS.every((q) => isValidRatingValue(ratings[q.key]));
}
