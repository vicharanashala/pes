import { Schema, model, Document, Types } from "mongoose";

export interface IEvaluation extends Document {
  exam: Types.ObjectId;
  evaluator?: Types.ObjectId; // Optional: empty if in the unassigned extra pool
  evaluatee: Types.ObjectId;
  marks: number[];
  feedback: string;
  status: 'pending' | 'completed';
  flagged: boolean;
  isExtra: boolean;
}

const evaluationSchema = new Schema<IEvaluation>({
  exam: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
  evaluator: { type: Schema.Types.ObjectId, ref: 'User' }, // Removed required to allow unassigned papers
  evaluatee: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  marks: [{ type: Number, required: true }],
  feedback: { type: String },
  status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
  flagged: { type: Boolean, default: false },
  isExtra: { type: Boolean, default: false },
});

export const Evaluation = model<IEvaluation>('Evaluation', evaluationSchema);
