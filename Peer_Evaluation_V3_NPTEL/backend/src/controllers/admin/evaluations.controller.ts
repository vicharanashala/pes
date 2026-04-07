import { Request, Response } from 'express';
import { Evaluation } from '../../models/Evaluation.ts';
import { User } from '../../models/User.ts';
import { EvaluationService } from '../../services/EvaluationService.ts';
import { Types } from 'mongoose';

export const getEvaluationsOverview = async (req: Request, res: Response): Promise<void> => {
  try {
    const total = await Evaluation.countDocuments();
    const pending = await Evaluation.countDocuments({ status: 'pending' });
    const overdue = await Evaluation.countDocuments({ 
        status: 'pending', 
        deadline: { $lt: new Date() } 
    });
    const reassignedCount = await Evaluation.countDocuments({ reassignmentCount: { $gt: 0 } });

    const evaluations = await Evaluation.find()
      .populate('evaluator', 'name email')
      .populate('evaluatee', 'name email')
      .sort({ deadline: 1 });

    res.json({
      statistics: {
        total,
        pending,
        overdue,
        reassignedCount
      },
      evaluations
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
    await EvaluationService.reassignTask(evaluation._id as unknown as Types.ObjectId);
    
    res.json({ message: 'Evaluation reassigned successfully' });
  } catch (error) {
    console.error('Error in manualReassign:', error);
    res.status(500).json({ message: 'Failed to reassign evaluation' });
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
