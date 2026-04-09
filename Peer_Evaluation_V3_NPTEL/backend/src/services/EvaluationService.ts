import { Evaluation } from '../models/Evaluation.ts';
import { User } from '../models/User.ts';
import { Notification } from '../models/Notification.ts';
import { Types } from 'mongoose';

const parsedEscalationThreshold = Number.parseInt(
  process.env.ESCALATION_REASSIGNMENT_THRESHOLD ?? '3',
  10
);

export const ESCALATION_REASSIGNMENT_THRESHOLD =
  Number.isFinite(parsedEscalationThreshold) && parsedEscalationThreshold >= 0
    ? parsedEscalationThreshold
    : 3;

export class EvaluationService {
  
  static async applyAccountabilityPenalty(userId: Types.ObjectId, evaluationId?: Types.ObjectId) {
    const student = await User.findById(userId);
    if (!student) return;

    student.missedDeadlines += 1;
    
    // Decrease their assigned evaluations count since they are no longer assigned to this
    if (student.assignedEvaluationsCount > 0) {
      student.assignedEvaluationsCount -= 1;
    }

    if (student.missedDeadlines === 1) {
      student.warnings = 1;
      console.log(`[Accountability] ⚠️ Warning issued to student ${userId}`);
    } else if (student.missedDeadlines === 2) {
      student.warnings = 2;
      console.log(`[Accountability] ⚠️ Second warning issued to student ${userId}`);
    } else if (student.missedDeadlines >= 3) {
      student.warnings = 3;
      student.isRestricted = true;
      console.log(`[Accountability] ⛔ Student ${userId} restricted due to 3 missed deadlines.`);
    }

    await student.save();

    await Notification.create({
      recipient: student._id,
      message: `You missed the evaluation deadline for an assigned task. The task is now overdue and your accountability record has been updated.`,
      relatedResource: evaluationId
        ? {
            type: 'evaluation',
            id: evaluationId,
          }
        : undefined,
    });
  }

  static async findStudentForReassignment(examId: Types.ObjectId, excludedUserIds: Types.ObjectId[]) {
    // Priority: Least Load First
    // Exclude the current & past evaluators, and anyone restricted
    const potentials = await User.find({
      role: 'student',
      _id: { $nin: excludedUserIds },
      isRestricted: false
    }).sort({ assignedEvaluationsCount: 1, missedDeadlines: 1 });

    if (potentials.length === 0) return null;
    return potentials[0]; // Returns the student with the lowest assigned count
  }

  static async markTaskOverdue(evaluationId: Types.ObjectId) {
    const evaluation = await Evaluation.findById(evaluationId);
    if (!evaluation || evaluation.status !== 'pending') return null;

    evaluation.status = 'overdue';
    await evaluation.save();
    return evaluation;
  }

  static async reassignTask(evaluationId: Types.ObjectId, options?: { override?: boolean }) {
    const evaluation = await Evaluation.findById(evaluationId);
    if (!evaluation) return null;

    const override = options?.override === true;

    if (!override && !['pending', 'overdue'].includes(evaluation.status)) return null;

    console.log(`[Reassignment] Processing evaluation ${evaluation._id}${override ? ' with admin override' : ''}`);

    // Track the previous evaluator for penalties
    const previousEvaluatorId = evaluation.evaluator;

    // Apply penalties only for regular reassignment flows, not manual overrides.
    if (!override) {
      await this.applyAccountabilityPenalty(previousEvaluatorId, evaluation._id as Types.ObjectId);
    }

    // Prevent infinite reassignment loops
    if (!override && evaluation.reassignmentCount >= ESCALATION_REASSIGNMENT_THRESHOLD) {
      console.log(
        `[Escalation] Task ${evaluation._id} reached the reassignment threshold (${ESCALATION_REASSIGNMENT_THRESHOLD}). Escalating to TA/Teacher.`
      );
      evaluation.status = 'escalated';
      await evaluation.save();
      return null;
    }

    // Add current to history
    if (!evaluation.evaluatorsHistory.some((id) => id.toString() === previousEvaluatorId.toString())) {
      evaluation.evaluatorsHistory.push(previousEvaluatorId);
    }

    // Find new student
    const newStudent = await this.findStudentForReassignment(
      evaluation.exam, 
      [...evaluation.evaluatorsHistory, evaluation.evaluatee] // exclude the person being evaluated and past evaluators
    );

    if (!newStudent) {
      console.log(`[Escalation] Could not find any student to reassign task ${evaluation._id}.`);
      evaluation.status = 'escalated';
      await evaluation.save();
      return null;
    }

    // Assign to new student
    evaluation.evaluator = newStudent._id as Types.ObjectId;
    evaluation.reassignmentCount += 1;
    evaluation.status = 'pending';
    
    // Extend deadline by another 24 hours
    const newDeadline = new Date();
    newDeadline.setHours(newDeadline.getHours() + 24);
    evaluation.deadline = newDeadline;

    await evaluation.save();

    // Increment new student's load
    newStudent.assignedEvaluationsCount += 1;
    await newStudent.save();

    await Notification.create({
      recipient: newStudent._id,
      message: `Urgent: An evaluation task has been reassigned to you. You have 24 hours to complete it.`,
      relatedResource: {
        type: 'evaluation',
        id: evaluation._id
      }
    });

    console.log(`[Reassignment] Success: Task ${evaluationId} reassigned from ${previousEvaluatorId} to ${newStudent._id}`);
    return evaluation;
  }
}
