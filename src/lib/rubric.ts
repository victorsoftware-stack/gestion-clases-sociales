export interface RubricWeightItem {
  weightPercent: number | string;
}

export interface RubricScoreItem {
  score: number | string;
  weightPercent: number | string;
}

function toCents(value: number | string): number {
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) {
    throw new Error(`Invalid numeric value: ${value}`);
  }
  return Math.round(num * 100);
}

export function validateRubricWeights(
  items: RubricWeightItem[],
  requireExact100 = true
): { valid: boolean; totalPercent: number; error?: string } {
  if (items.length === 0) {
    return { valid: false, totalPercent: 0, error: "RUBRIC_EMPTY" };
  }

  let totalCents = 0;
  for (const item of items) {
    const cents = toCents(item.weightPercent);
    if (cents <= 0 || cents > 10000) {
      return {
        valid: false,
        totalPercent: totalCents / 100,
        error: "INVALID_CRITERION_WEIGHT",
      };
    }
    totalCents += cents;
  }

  if (totalCents > 10000) {
    return {
      valid: false,
      totalPercent: totalCents / 100,
      error: "WEIGHTS_EXCEED_100",
    };
  }

  if (requireExact100 && totalCents !== 10000) {
    return {
      valid: false,
      totalPercent: totalCents / 100,
      error: "WEIGHTS_MUST_EQUAL_100",
    };
  }

  return { valid: true, totalPercent: totalCents / 100 };
}

export function calculateWeightedScore(
  items: RubricScoreItem[],
  maxScore = 5.0
): string {
  const weightCheck = validateRubricWeights(items, true);
  if (!weightCheck.valid) {
    throw new Error(weightCheck.error ?? "INVALID_RUBRIC_WEIGHTS");
  }

  const maxCents = toCents(maxScore);
  // scoreCents * weightCents -> scale 10^4, divide by 10000 (100% * 100) to get cents
  let weightedSum = 0;

  for (const item of items) {
    const scoreCents = toCents(item.score);
    if (scoreCents < 0 || scoreCents > maxCents) {
      throw new Error("SCORE_OUT_OF_RANGE");
    }
    const weightCents = toCents(item.weightPercent);
    weightedSum += scoreCents * weightCents;
  }

  const finalCents = Math.round(weightedSum / 10000);
  return (finalCents / 100).toFixed(2);
}

export function computeSubmissionStatus(
  submittedAt: Date,
  dueDate: Date,
  allowLate: boolean
): "submitted" | "late" {
  if (submittedAt.getTime() <= dueDate.getTime()) {
    return "submitted";
  }
  if (!allowLate) {
    throw new Error("DEADLINE_PASSED");
  }
  return "late";
}

export function calculateSimpleAverage(scores: Array<number | string>): string {
  if (scores.length === 0) return "0.00";
  const sumCents = scores.reduce<number>((acc, s) => acc + toCents(s), 0);
  return (Math.round(sumCents / scores.length) / 100).toFixed(2);
}
