import { Schema, model, Document, Types } from "mongoose";

export interface IEvaluation extends Document {
  exam: Types.ObjectId;
  evaluator: Types.ObjectId;
  assignedTo?: Types.ObjectId;
  evaluatee: Types.ObjectId;
  marks: number[];
  feedback: string;
  status: 'pending' | 'completed' | 'overdue' | 'escalated';
  flagged: boolean;
  deadline: Date;
  evaluatorsHistory: Types.ObjectId[];
  reassignmentCount: number;
}

const evaluationSchema = new Schema<IEvaluation>({
  exam: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
  evaluator: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  evaluatee: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  marks: [{ type: Number, required: true }],
  feedback: { type: String },
  status: { type: String, enum: ['pending', 'completed', 'overdue', 'escalated'], default: 'pending' },
  flagged: { type: Boolean, default: false },
  deadline: { type: Date, required: true },
  evaluatorsHistory: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  reassignmentCount: { type: Number, default: 0 },
});

evaluationSchema.virtual('assignedTo')
  .get(function (this: IEvaluation) {
    return this.evaluator;
  })
  .set(function (this: IEvaluation, value: Types.ObjectId) {
    this.evaluator = value;
  });

evaluationSchema.set('toJSON', { virtuals: true });
evaluationSchema.set('toObject', { virtuals: true });

export const Evaluation = model<IEvaluation>('Evaluation', evaluationSchema);
