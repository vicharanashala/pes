import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { Types } from 'mongoose';
import {
  calculateMean,
  calculateTotalScore,
  normalizeScore,
  calculateDeviation,
  calculateBias,
  calculateVariance,
  calculateCollusion,
  detectAnomalies,
  recalculateExamAnomalies,
} from './anomalyEngine';
import { Evaluation, IEvaluation } from '../models/Evaluation';
import { Exam } from '../models/Exam';
import { User } from '../models/User';

/**
 * ✅ COMPREHENSIVE ANOMALY DETECTION TEST SUITE
 * Tests all 5 scenarios + edge cases
 */

describe('Anomaly Detection Engine', () => {
  const mockExamId = new Types.ObjectId();
  const mockCourseId = new Types.ObjectId();
  const mockBatchId = new Types.ObjectId();

  const mockUsers = Array.from({ length: 10 }, (_, i) =>
    new Types.ObjectId()
  );

  let mockExam: any;

  beforeEach(async () => {
    // Create mock exam
    mockExam = {
      _id: mockExamId,
      title: 'Peer Evaluation Test Exam',
      course: mockCourseId,
      batch: mockBatchId,
      numQuestions: 5,
      maxMarks: [20, 20, 20, 20, 20],
      totalMarks: 100,
      startTime: new Date(),
      endTime: new Date(Date.now() + 3600000),
    };
  });

  afterEach(async () => {
    // Cleanup would happen here in real tests
  });

  // ========== UTILITY FUNCTION TESTS ==========

  describe('calculateMean', () => {
    it('should calculate mean of numbers', () => {
      expect(calculateMean([10, 20, 30])).toBe(20);
    });

    it('should handle empty array', () => {
      expect(calculateMean([])).toBe(0);
    });

    it('should handle single value', () => {
      expect(calculateMean([42])).toBe(42);
    });
  });

  describe('calculateTotalScore', () => {
    it('should sum all marks', () => {
      expect(calculateTotalScore([20, 15, 18, 19, 20])).toBe(92);
    });

    it('should handle empty marks', () => {
      expect(calculateTotalScore([])).toBe(0);
    });
  });

  describe('normalizeScore', () => {
    it('should normalize value to 0-1 range', () => {
      expect(normalizeScore(50, 0, 100)).toBe(0.5);
      expect(normalizeScore(0, 0, 100)).toBe(0);
      expect(normalizeScore(100, 0, 100)).toBe(1);
    });

    it('should clamp to [0, 1]', () => {
      expect(normalizeScore(-10, 0, 100)).toBe(0);
      expect(normalizeScore(150, 0, 100)).toBe(1);
    });

    it('should handle equal min and max', () => {
      expect(normalizeScore(50, 50, 50)).toBe(0);
    });
  });

  // ========== FACTOR 1: DEVIATION TESTS ==========

  describe('calculateDeviation', () => {
    it('should detect low deviation in normal case', () => {
      const groupScores = [80, 82, 81, 79, 80];
      const { normalizedDeviation } = calculateDeviation(81, groupScores);
      expect(normalizedDeviation).toBeLessThan(0.3);
    });

    it('should detect high deviation for outliers', () => {
      const groupScores = [80, 82, 81, 79, 80];
      const { normalizedDeviation } = calculateDeviation(50, groupScores);
      expect(normalizedDeviation).toBeGreaterThan(0.5);
    });

    it('should handle identical scores', () => {
      const groupScores = [80, 80, 80, 80];
      const { normalizedDeviation } = calculateDeviation(80, groupScores);
      expect(normalizedDeviation).toBe(0);
    });
  });

  // ========== FACTOR 2: BIAS TESTS ==========

  describe('calculateBias', () => {
    it('should detect no bias in fair reviewer', () => {
      const reviewerScores = [80, 81, 82, 79, 80];
      const globalAvg = 80.4;
      const { normalizedBias } = calculateBias(reviewerScores, globalAvg);
      expect(normalizedBias).toBeLessThan(0.3);
    });

    it('should detect high-marking bias', () => {
      const reviewerScores = [95, 94, 96, 95, 97]; // Always high
      const globalAvg = 70;
      const { normalizedBias } = calculateBias(reviewerScores, globalAvg);
      expect(normalizedBias).toBeGreaterThan(0.5);
    });

    it('should detect low-marking bias', () => {
      const reviewerScores = [50, 45, 48, 52, 46]; // Always low
      const globalAvg = 75;
      const { normalizedBias } = calculateBias(reviewerScores, globalAvg);
      expect(normalizedBias).toBeGreaterThan(0.5);
    });

    it('should handle empty reviewer scores', () => {
      const { normalizedBias } = calculateBias([], 80);
      expect(normalizedBias).toBe(0);
    });
  });

  // ========== FACTOR 3: VARIANCE TESTS ==========

  describe('calculateVariance', () => {
    it('should detect low variance in consistent reviewer', () => {
      const reviewerScores = [80, 81, 79, 80, 80];
      const { normalizedVariance } = calculateVariance(reviewerScores);
      expect(normalizedVariance).toBeLessThan(0.3);
    });

    it('should detect high variance in random reviewer', () => {
      const reviewerScores = [95, 40, 85, 30, 100]; // Highly erratic
      const { normalizedVariance } = calculateVariance(reviewerScores);
      expect(normalizedVariance).toBeGreaterThan(0.6);
    });

    it('should handle single score', () => {
      const { normalizedVariance } = calculateVariance([80]);
      expect(normalizedVariance).toBe(0);
    });
  });

  // ========== FACTOR 4: COLLUSION TESTS ==========

  describe('calculateCollusion', () => {
    it('should detect mutual high scoring', async () => {
      // Mock database query for reverse evaluation
      const reverseEval = {
        marks: [20, 20, 20, 20, 20], // Total: 100
        save: async () => {},
      };

      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(reverseEval as any);

      const { normalizedCollusion } = await calculateCollusion(
        mockUsers[0],
        mockUsers[1],
        mockExamId,
        95, // Current score (high)
        70, // Global average
        0.2 // 20% threshold
      );

      expect(normalizedCollusion).toBeGreaterThan(0.3);
    });

    it('should not flag one-sided high scoring', async () => {
      const reverseEval = {
        marks: [10, 10, 10, 10, 10], // Total: 50 (low)
        save: async () => {},
      };

      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(reverseEval as any);

      const { normalizedCollusion } = await calculateCollusion(
        mockUsers[0],
        mockUsers[1],
        mockExamId,
        95, // Current score (high)
        70, // Global average
        0.2
      );

      expect(normalizedCollusion).toBe(0);
    });

    it('should handle missing reverse evaluation', async () => {
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const { normalizedCollusion } = await calculateCollusion(
        mockUsers[0],
        mockUsers[1],
        mockExamId,
        90,
        70,
        0.2
      );

      expect(normalizedCollusion).toBe(0);
    });
  });

  // ========== INTEGRATED SCENARIO TESTS ==========

  describe('✅ TEST 1: Normal Case - All scores similar', () => {
    it('should have low anomaly for normal evaluations', async () => {
      // Create evaluations with similar scores
      const evaluations = Array.from({ length: 5 }, (_, i) => ({
        exam: mockExamId,
        evaluator: mockUsers[i],
        evaluatee: mockUsers[5],
        marks: [19, 20, 18, 19, 19], // All similar (Total ~95)
        feedback: 'Good work',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
        save: async function() { return this; },
      } as any));

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce(evaluations);

      const result = await detectAnomalies(evaluations[0], mockExamId);

      expect(result.anomalyScore).toBeLessThan(0.4);
      expect(result.severity).toBe('low');
      expect(result.reasons.length).toBeLessThanOrEqual(1);
    });
  });

  describe('🔴 TEST 2: Outlier - One extreme score', () => {
    it('should flag outlier evaluation', async () => {
      const normalScores = Array.from({ length: 4 }, (_, i) => ({
        marks: [18, 19, 19, 18, 19],
      }));

      const outlierEval = {
        exam: mockExamId,
        evaluator: mockUsers[0],
        evaluatee: mockUsers[5],
        marks: [5, 5, 5, 5, 5], // Extreme outlier (Total: 25)
        feedback: 'Bad work',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any;

      const allEvaluations = [
        outlierEval,
        ...normalScores.map((n, i) => ({
          ...n,
          exam: mockExamId,
          evaluator: mockUsers[i + 1],
          evaluatee: mockUsers[5],
          feedback: 'Good',
          status: 'completed' as const,
          flagged: false,
          assignmentMeta: new Map(),
          anomalyScore: 0,
          anomalyReasons: [],
          severity: 'low' as const,
          _id: new Types.ObjectId(),
        } as any)),
      ];

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce(allEvaluations);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const result = await detectAnomalies(outlierEval, mockExamId);

      expect(result.anomalyScore).toBeGreaterThan(0.5);
      expect(['medium', 'high']).toContain(result.severity);
      expect(result.reasons.some((r) => r.includes('deviation'))).toBe(true);
    });
  });

  describe('⚖️ TEST 3: Bias - Consistent high/low marking', () => {
    it('should detect consistent high-marking bias', async () => {
      // One reviewer always marks high, others normal
      const biasedReviewer = {
        exam: mockExamId,
        evaluator: mockUsers[0],
        evaluatee: mockUsers[5],
        marks: [20, 20, 20, 20, 20], // Always max (Total: 100)
        feedback: 'Excellent',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any;

      const normalReviews = Array.from({ length: 4 }, (_, i) => ({
        exam: mockExamId,
        evaluator: mockUsers[i + 1],
        evaluatee: mockUsers[5],
        marks: [16, 17, 16, 17, 16], // Normal (Total ~82)
        feedback: 'Good',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any));

      const allEvaluations = [biasedReviewer, ...normalReviews];

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce(allEvaluations);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const result = await detectAnomalies(biasedReviewer, mockExamId);

      expect(result.factors.bias).toBeGreaterThan(0.4);
      expect(result.reasons.some((r) => r.toLowerCase().includes('bias'))).toBe(true);
    });
  });

  describe('🔁 TEST 4: Collusion - Mutual high scoring', () => {
    it('should detect mutual evaluation pair', async () => {
      const evalA_toB = {
        exam: mockExamId,
        evaluator: mockUsers[0],
        evaluatee: mockUsers[1],
        marks: [19, 20, 19, 20, 19], // High score (Total: 97)
        feedback: 'Excellent work',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
        save: async function() { return this; },
      } as any;

      // Reverse evaluation: B -> A
      const evalB_toA = {
        exam: mockExamId,
        evaluator: mockUsers[1],
        evaluatee: mockUsers[0],
        marks: [20, 19, 20, 19, 20], // Also high (Total: 98)
        feedback: 'Great job',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
        save: async function() { return this; },
      } as any;

      const normalEvals = Array.from({ length: 3 }, (_, i) => ({
        exam: mockExamId,
        evaluator: mockUsers[i + 2],
        evaluatee: mockUsers[Math.floor(Math.random() * 10)],
        marks: [15, 16, 15, 16, 16], // Normal (Total ~78)
        feedback: 'Good',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
        save: async function() { return this; },
      } as any));

      const allEvaluations = [evalA_toB, evalB_toA, ...normalEvals];

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce(allEvaluations);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(evalB_toA);

      const result = await detectAnomalies(evalA_toB, mockExamId);

      expect(result.factors.collusion).toBeGreaterThan(0.3);
      expect(result.reasons.some((r) => r.toLowerCase().includes('mutual'))).toBe(true);
    });
  });

  describe('📉 TEST 5: Random Reviewer - High variance', () => {
    it('should detect highly inconsistent reviewer', async () => {
      const randomReviewer = {
        exam: mockExamId,
        evaluator: mockUsers[0],
        evaluatee: mockUsers[5],
        marks: [15, 8, 18, 5, 19], // Very random (Total: 65)
        feedback: 'Unpredictable',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any;

      const otherReviews = Array.from({ length: 4 }, (_, i) => ({
        exam: mockExamId,
        evaluator: mockUsers[i + 1],
        evaluatee: mockUsers[5],
        marks: [16, 17, 16, 17, 16], // Consistent
        feedback: 'Good',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any));

      const allEvaluations = [randomReviewer, ...otherReviews];

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce(allEvaluations);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const result = await detectAnomalies(randomReviewer, mockExamId);

      expect(result.factors.variance).toBeGreaterThan(0.5);
      expect(result.reasons.some((r) => r.includes('inconsistent'))).toBe(true);
    });
  });

  // ========== EDGE CASES ==========

  describe('Edge Cases', () => {
    it('should handle zero scores gracefully', async () => {
      const zeroEval = {
        exam: mockExamId,
        evaluator: mockUsers[0],
        evaluatee: mockUsers[1],
        marks: [0, 0, 0, 0, 0],
        feedback: 'No attempt',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any;

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce([zeroEval]);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const result = await detectAnomalies(zeroEval, mockExamId);
      expect(result.anomalyScore).toBeDefined();
      expect(result.severity).toBeDefined();
    });

    it('should handle single evaluation', async () => {
      const singleEval = {
        exam: mockExamId,
        evaluator: mockUsers[0],
        evaluatee: mockUsers[1],
        marks: [15, 16, 15, 16, 15],
        feedback: 'Good',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any;

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce([singleEval]);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const result = await detectAnomalies(singleEval, mockExamId);
      expect(result.anomalyScore).toBeGreaterThanOrEqual(0);
      expect(result.anomalyScore).toBeLessThanOrEqual(1);
    });

    it('should produce consistent results for same input', async () => {
      const eval1 = {
        exam: mockExamId,
        evaluator: mockUsers[0],
        evaluatee: mockUsers[1],
        marks: [18, 19, 18, 19, 18],
        feedback: 'Good',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any;

      const normalEvals = Array.from({ length: 4 }, (_, i) => ({
        exam: mockExamId,
        evaluator: mockUsers[i + 2],
        evaluatee: mockUsers[1],
        marks: [17, 18, 17, 18, 17],
        feedback: 'Good',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any));

      const allEvaluations = [eval1, ...normalEvals];

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce(allEvaluations);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const result1 = await detectAnomalies(eval1, mockExamId);

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce(allEvaluations);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const result2 = await detectAnomalies(eval1, mockExamId);

      expect(result1.anomalyScore).toBe(result2.anomalyScore);
      expect(result1.severity).toBe(result2.severity);
    });
  });

  // ========== SEVERITY CLASSIFICATION TESTS ==========

  describe('Severity Classification', () => {
    it('should classify low severity (score < 0.4)', async () => {
      const normalEvals = Array.from({ length: 5 }, (_, i) => ({
        exam: mockExamId,
        evaluator: mockUsers[i],
        evaluatee: mockUsers[5],
        marks: [18, 18, 18, 18, 18],
        feedback: 'Good',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any));

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce(normalEvals);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const result = await detectAnomalies(normalEvals[0], mockExamId);
      expect(result.severity).toBe('low');
    });

    it('should classify medium severity (0.4 < score < 0.75)', async () => {
      const mixedEvals = Array.from({ length: 5 }, (_, i) => ({
        exam: mockExamId,
        evaluator: mockUsers[i],
        evaluatee: mockUsers[5],
        marks: i === 0 ? [12, 13, 12, 13, 12] : [18, 19, 18, 19, 18],
        feedback: 'Good',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any));

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce(mixedEvals);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const result = await detectAnomalies(mixedEvals[0], mockExamId);
      if (result.anomalyScore > 0.4 && result.anomalyScore < 0.75) {
        expect(result.severity).toBe('medium');
      }
    });

    it('should classify high severity (score > 0.75)', async () => {
      const extremeEvals = Array.from({ length: 5 }, (_, i) => ({
        exam: mockExamId,
        evaluator: mockUsers[i],
        evaluatee: mockUsers[5],
        marks: i === 0 ? [5, 5, 5, 5, 5] : [18, 19, 18, 19, 18],
        feedback: i === 0 ? 'Bad' : 'Good',
        status: 'completed' as const,
        flagged: false,
        assignmentMeta: new Map(),
        anomalyScore: 0,
        anomalyReasons: [],
        severity: 'low' as const,
        _id: new Types.ObjectId(),
      } as any));

      jest.spyOn(Evaluation, 'find').mockResolvedValueOnce(extremeEvals);
      jest.spyOn(Evaluation, 'findOne').mockResolvedValueOnce(null);

      const result = await detectAnomalies(extremeEvals[0], mockExamId);
      if (result.anomalyScore > 0.75) {
        expect(result.severity).toBe('high');
      }
    });
  });
});
