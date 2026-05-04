import { IEvaluation } from "../models/Evaluation.ts";
import { Evaluation } from "../models/Evaluation.ts";
import { Types } from "mongoose";

/**
 * AnomalyDetectionResult: Output from anomaly detection
 */
export interface AnomalyDetectionResult {
  anomalyScore: number;
  severity: 'low' | 'medium' | 'high';
  reasons: string[];
  factors: {
    deviation: number;
    bias: number;
    variance: number;
    collusion: number;
  };
}

/**
 * Utility: Calculate mean of array
 */
export function calculateMean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

/**
 * Utility: Calculate total score from marks array
 */
export function calculateTotalScore(marks: number[]): number {
  return marks.reduce((sum, mark) => sum + mark, 0);
}

/**
 * Utility: Normalize value to 0-1 range using min-max scaling
 */
export function normalizeScore(value: number, min: number, max: number): number {
  if (max === min) return 0;
  const normalized = (value - min) / (max - min);
  return Math.max(0, Math.min(1, normalized)); // Clamp to [0, 1]
}

/**
 * FACTOR 1: Score Deviation
 * Measures how far evaluation is from group average
 */
export function calculateDeviation(
  evaluatorTotalScore: number,
  groupTotalScores: number[]
): { deviation: number; normalizedDeviation: number } {
  const groupMean = calculateMean(groupTotalScores);
  const deviation = Math.abs(evaluatorTotalScore - groupMean);

  // Normalize using group standard deviation
  const variance = groupTotalScores.reduce(
    (sum, score) => sum + Math.pow(score - groupMean, 2),
    0
  ) / groupTotalScores.length;
  const stdDev = Math.sqrt(variance);

  // If all scores are identical, no deviation
  if (stdDev === 0) return { deviation: 0, normalizedDeviation: 0 };

  // z-score normalization and clamp
  const normalizedDeviation = normalizeScore(
    Math.min(deviation, groupMean + 3 * stdDev), // Cap at 3 sigma
    0,
    groupMean + 3 * stdDev
  );

  return { deviation, normalizedDeviation };
}

/**
 * FACTOR 2: Reviewer Bias
 * Detects if reviewer consistently gives very high or very low marks
 */
export function calculateBias(
  reviewerTotalScores: number[],
  globalAverageScore: number
): { bias: number; normalizedBias: number } {
  if (reviewerTotalScores.length === 0) {
    return { bias: 0, normalizedBias: 0 };
  }

  const reviewerAverage = calculateMean(reviewerTotalScores);
  const bias = reviewerAverage - globalAverageScore;

  // Normalize: assume bias ranges from -globalAvg to +globalAvg
  const normalizedBias = normalizeScore(
    Math.abs(bias),
    0,
    globalAverageScore * 0.5 // Consider 50% deviation as max bias
  );

  return { bias, normalizedBias };
}

/**
 * FACTOR 3: Consistency (Variance)
 * High variance = unreliable/random scoring
 */
export function calculateVariance(
  reviewerTotalScores: number[]
): { variance: number; normalizedVariance: number } {
  if (reviewerTotalScores.length <= 1) {
    return { variance: 0, normalizedVariance: 0 };
  }

  const mean = calculateMean(reviewerTotalScores);
  const variance = reviewerTotalScores.reduce(
    (sum, score) => sum + Math.pow(score - mean, 2),
    0
  ) / reviewerTotalScores.length;

  const stdDev = Math.sqrt(variance);

  // Normalize using coefficient of variation (CV)
  const cv = mean !== 0 ? stdDev / mean : 0;
  const normalizedVariance = normalizeScore(cv, 0, 0.5); // CV > 0.5 is high variance

  return { variance, normalizedVariance };
}

/**
 * FACTOR 4: Collusion Detection
 * Detects mutual high scoring between pairs (A → B high AND B → A high)
 */
export async function calculateCollusion(
  evaluatorId: Types.ObjectId,
  evaluateeId: Types.ObjectId,
  examId: Types.ObjectId,
  currentScore: number,
  globalAverageScore: number,
  threshold: number = 0.2 // 20% above average
): Promise<{ collusion: number; normalizedCollusion: number }> {
  try {
    // Find reverse evaluation (evaluatee → evaluator)
    const reverseEvaluation = await Evaluation.findOne({
      evaluator: evaluateeId,
      evaluatee: evaluatorId,
      exam: examId,
      status: "completed",
    });

    if (!reverseEvaluation) {
      return { collusion: 0, normalizedCollusion: 0 };
    }

    const reverseScore = calculateTotalScore(reverseEvaluation.marks);
    const collusionThreshold = globalAverageScore * (1 + threshold);

    // Both scores are significantly above average
    if (currentScore > collusionThreshold && reverseScore > collusionThreshold) {
      // Both reviewed each other favorably - potential collusion
      const collusionScore = Math.min(1, (currentScore + reverseScore) / (2 * collusionThreshold));
      return { collusion: collusionScore, normalizedCollusion: collusionScore };
    }

    return { collusion: 0, normalizedCollusion: 0 };
  } catch (error) {
    console.error("Error calculating collusion:", error);
    return { collusion: 0, normalizedCollusion: 0 };
  }
}

/**
 * MAIN: Detect Anomalies for a Single Evaluation
 */
export async function detectAnomalies(
  evaluation: IEvaluation,
  examId: Types.ObjectId
): Promise<AnomalyDetectionResult> {
  const reasons: string[] = [];

  // Get all evaluations for this exam
  const allEvaluations = await Evaluation.find({
    exam: examId,
    status: "completed",
  });

  if (allEvaluations.length === 0) {
    return {
      anomalyScore: 0,
      severity: 'low',
      reasons: ["No completed evaluations to compare"],
      factors: { deviation: 0, bias: 0, variance: 0, collusion: 0 },
    };
  }

  const evaluatorId = evaluation.evaluator;
  const evaluateeId = evaluation.evaluatee;
  const currentTotalScore = calculateTotalScore(evaluation.marks);

  // === FACTOR 1: Deviation ===
  const groupTotalScores = allEvaluations.map((e) =>
    calculateTotalScore(e.marks)
  );
  const { normalizedDeviation } = calculateDeviation(
    currentTotalScore,
    groupTotalScores
  );

  if (normalizedDeviation > 0.7) {
    reasons.push("High deviation from group average");
  }

  // === FACTOR 2: Bias ===
  const reviewerEvaluations = allEvaluations.filter((e) =>
    e.evaluator.equals(evaluatorId)
  );
  const reviewerTotalScores = reviewerEvaluations.map((e) =>
    calculateTotalScore(e.marks)
  );
  const globalAverageScore = calculateMean(groupTotalScores);
  const { normalizedBias } = calculateBias(reviewerTotalScores, globalAverageScore);

  if (normalizedBias > 0.6) {
    const isHigh =
      calculateMean(reviewerTotalScores) > globalAverageScore;
    reasons.push(
      isHigh ? "Reviewer consistently gives high marks (bias)" : "Reviewer consistently gives low marks (bias)"
    );
  }

  // === FACTOR 3: Variance ===
  const { normalizedVariance } = calculateVariance(reviewerTotalScores);

  if (normalizedVariance > 0.6) {
    reasons.push("Reviewer scoring is highly inconsistent");
  }

  // === FACTOR 4: Collusion ===
  const { normalizedCollusion } = await calculateCollusion(
    evaluatorId,
    evaluateeId,
    examId,
    currentTotalScore,
    globalAverageScore
  );

  if (normalizedCollusion > 0.5) {
    reasons.push("Potential mutual evaluation pair detected");
  }

  // === FINAL SCORE ===
  // Weighted combination: 0.4 deviation + 0.2 bias + 0.2 variance + 0.2 collusion
  const anomalyScore =
    0.4 * normalizedDeviation +
    0.2 * normalizedBias +
    0.2 * normalizedVariance +
    0.2 * normalizedCollusion;

  // === SEVERITY ===
  let severity: 'low' | 'medium' | 'high' = 'low';
  if (anomalyScore > 0.75) {
    severity = 'high';
  } else if (anomalyScore > 0.4) {
    severity = 'medium';
  }

  return {
    anomalyScore: Math.round(anomalyScore * 100) / 100, // Round to 2 decimals
    severity,
    reasons,
    factors: {
      deviation: normalizedDeviation,
      bias: normalizedBias,
      variance: normalizedVariance,
      collusion: normalizedCollusion,
    },
  };
}

/**
 * Recalculate anomalies for all evaluations in an exam
 * Call this after a new evaluation is submitted
 */
export async function recalculateExamAnomalies(
  examId: Types.ObjectId
): Promise<void> {
  try {
    const allEvaluations = await Evaluation.find({
      exam: examId,
      status: "completed",
    });

    for (const evaluation of allEvaluations) {
      const result = await detectAnomalies(evaluation, examId);

      evaluation.anomalyScore = result.anomalyScore;
      evaluation.severity = result.severity;
      evaluation.anomalyReasons = result.reasons;
      evaluation.flagged = result.anomalyScore > 0.5; // Auto-flag if score > 0.5

      await evaluation.save();
    }

    console.log(`Recalculated anomalies for ${allEvaluations.length} evaluations in exam ${examId}`);
  } catch (error) {
    console.error("Error recalculating exam anomalies:", error);
    throw error;
  }
}
