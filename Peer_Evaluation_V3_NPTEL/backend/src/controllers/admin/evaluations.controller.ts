import { Request, Response } from 'express';
import { Evaluation } from '../../models/Evaluation.ts';
import {
  ESCALATION_REASSIGNMENT_THRESHOLD,
  EvaluationService,
} from '../../services/EvaluationService.ts';
import { Types } from 'mongoose';
import { Submission } from '../../models/Submission.ts';
import { clearDashboardSeedData, seedDatabase } from '../../seed/seedData.ts';

const getEntityId = (value: any) => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value._id) return value._id.toString();
  return value.toString();
};

const isDashboardDemoUser = (user: any) => {
  const email = typeof user?.email === 'string' ? user.email : '';
  return email.endsWith('.dashboard@example.com');
};

export const getEvaluationsOverview = async (req: Request, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const total = await Evaluation.countDocuments();
    const pending = await Evaluation.countDocuments({ status: 'pending' });
    const overdue = await Evaluation.countDocuments({
        status: { $in: ['pending', 'overdue'] },
        deadline: { $lt: now }
    });
    const escalated = await Evaluation.countDocuments({ status: 'escalated' });
    const reassignedCount = await Evaluation.countDocuments({ reassignmentCount: { $gt: 0 } });

    const evaluations = await Evaluation.find()
      .populate('evaluator', 'name email')
      .populate('evaluatee', 'name email')
      .populate('exam', 'title')
      .sort({ deadline: 1 });

    const submissionKeys = evaluations
      .map((evaluation) => ({
        exam: getEntityId(evaluation.exam),
        student: getEntityId(evaluation.evaluatee),
      }))
      .filter((item): item is { exam: string; student: string } => Boolean(item.exam && item.student));

    const submissions = submissionKeys.length
      ? await Submission.find({
          $or: submissionKeys.map(({ exam, student }) => ({
            exam,
            student,
          })),
        }).select('_id exam student')
      : [];

    const submissionLookup = new Map(
      submissions.map((submission) => [
        `${submission.exam.toString()}::${submission.student.toString()}`,
        String(submission._id),
      ])
    );

    const evaluationRows = evaluations.map((evaluation) => {
      const examId = getEntityId(evaluation.exam);
      const evaluateeId = getEntityId(evaluation.evaluatee);
      const submissionId =
        examId && evaluateeId ? submissionLookup.get(`${examId}::${evaluateeId}`) ?? null : null;
      const isOverdue =
        ['pending', 'overdue'].includes(evaluation.status) &&
        new Date(evaluation.deadline) < now;
      const isFrequentlyReassigned = evaluation.reassignmentCount >= ESCALATION_REASSIGNMENT_THRESHOLD;

      return {
        _id: evaluation._id,
        submissionId,
        assignedStudent: evaluation.evaluator,
        evaluatee: evaluation.evaluatee,
        exam: evaluation.exam,
        deadline: evaluation.deadline,
        status: evaluation.status,
        reassignmentCount: evaluation.reassignmentCount,
        isOverdue,
        isFrequentlyReassigned,
        isDashboardDemo:
          isDashboardDemoUser(evaluation.evaluator) || isDashboardDemoUser(evaluation.evaluatee),
      };
    });

    res.json({
      statistics: {
        total,
        pending,
        overdue,
        escalated,
        reassignedCount
      },
      evaluations: evaluationRows
    });
  } catch (error) {
    console.error('Error in getEvaluationsOverview:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const manualReassign = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    
    // Check if evaluation exists
    const evaluation = await Evaluation.findById(id);
    if (!evaluation) {
      res.status(404).json({ message: 'Evaluation not found' });
      return;
    }

    // Use existing auto-reassignment logic
    const reassignedEvaluation = await EvaluationService.reassignTask(
      evaluation._id as unknown as Types.ObjectId
    );

    if (!reassignedEvaluation) {
      res.status(400).json({ message: 'Evaluation could not be reassigned' });
      return;
    }
    
    res.json({ message: 'Evaluation reassigned successfully', evaluation: reassignedEvaluation });
  } catch (error) {
    console.error('Error in manualReassign:', error);
    res.status(500).json({ message: 'Failed to reassign evaluation' });
  }
};

export const updateEvaluationDeadline = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { deadline } = req.body;

    const parsedDeadline = deadline ? new Date(deadline) : null;
    if (!parsedDeadline || Number.isNaN(parsedDeadline.getTime())) {
      res.status(400).json({ message: 'A valid deadline is required.' });
      return;
    }

    const evaluation = await Evaluation.findById(id);
    if (!evaluation) {
      res.status(404).json({ message: 'Evaluation not found' });
      return;
    }

    evaluation.deadline = parsedDeadline;

    if (['pending', 'overdue'].includes(evaluation.status)) {
      evaluation.status = parsedDeadline <= new Date() ? 'overdue' : 'pending';
    }

    await evaluation.save();

    res.json({ message: 'Evaluation deadline updated successfully', evaluation });
  } catch (error) {
    console.error('Error in updateEvaluationDeadline:', error);
    res.status(500).json({ message: 'Failed to update evaluation deadline' });
  }
};

export const overrideReassignTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const evaluation = await Evaluation.findById(id);
    if (!evaluation) {
      res.status(404).json({ message: 'Evaluation not found' });
      return;
    }

    const reassignedEvaluation = await EvaluationService.reassignTask(
      evaluation._id as unknown as Types.ObjectId,
      { override: true }
    );

    if (!reassignedEvaluation) {
      res.status(400).json({ message: 'Override reassignment failed. No eligible student found.' });
      return;
    }

    res.json({
      message: 'Evaluation override reassigned successfully',
      evaluation: reassignedEvaluation,
    });
  } catch (error) {
    console.error('Error in overrideReassignTask:', error);
    res.status(500).json({ message: 'Failed to override reassign evaluation' });
  }
};

export const escalateTask = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    
    const evaluation = await Evaluation.findByIdAndUpdate(
        id, 
        { status: 'escalated' },
        { new: true }
    );
    
    if (!evaluation) {
      res.status(404).json({ message: 'Evaluation not found' });
      return;
    }

    res.json({ message: 'Evaluation escalated successfully', evaluation });
  } catch (error) {
    console.error('Error in escalateTask:', error);
    res.status(500).json({ message: 'Failed to escalate evaluation' });
  }
};

export const resetDashboardDemoData = async (_req: Request, res: Response): Promise<void> => {
  try {
    await clearDashboardSeedData();
    await seedDatabase();

    res.json({ message: 'Dashboard demo data reset successfully.' });
  } catch (error) {
    console.error('Error in resetDashboardDemoData:', error);
    res.status(500).json({ message: 'Failed to reset dashboard demo data' });
  }
};
