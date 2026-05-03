import { Request, Response, NextFunction } from 'express';
import { Flag } from '../../models/Flag.ts';
import { Evaluation } from '../../models/Evaluation.ts';

/**
 * DEPRECATED: Use flagEvaluation.controller.ts instead
 * This is kept for backward compatibility only
 */
export const flagEvaluationLegacy = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { evaluationId, flaggedById } = req.body;

    if (!evaluationId || !flaggedById) {
      res.status(400).json({ error: 'Missing evaluationId or flaggedById' });
      return;
    }

    const evaluation = await Evaluation.findById(evaluationId);
    if (!evaluation) {
      res.status(404).json({ error: 'Evaluation not found' });
      return;
    }

    // Avoid duplicate flagging
    const alreadyFlagged = await Flag.findOne({
      evaluation: evaluationId,
      flaggedBy: flaggedById,
    });

    if (alreadyFlagged) {
      res.status(409).json({ error: 'You have already flagged this evaluation' });
      return;
    }

    // Mark evaluation as flagged
    evaluation.flagged = true;
    await evaluation.save();

    // Create flag document with anomaly context
    await Flag.create({
      evaluation: evaluationId,
      flaggedBy: flaggedById,
      resolutionStatus: 'pending',
      anomalyContext: {
        anomalyScore: evaluation.anomalyScore || 0,
        severity: evaluation.severity || 'low',
        anomalyReasons: evaluation.anomalyReasons || [],
        studentComment: 'No comment',
      },
    });

    res.status(201).json({ 
      message: 'Evaluation flagged successfully',
      anomalyInfo: {
        score: evaluation.anomalyScore,
        severity: evaluation.severity,
      }
    });
  } catch (err) {
    console.error(err);
    next(err);
  }
};
