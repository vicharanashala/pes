import { Schema, model, Document, Types } from "mongoose";

export interface IIncentivization extends Document {
  batch: Types.ObjectId;
  student: Types.ObjectId;
  incentivePoints: number; // for checking extra papers
  penaltyPoints: number;   // for missing evaluations without leave
  extraEvalsCompleted: number;
}

const incentivizationSchema = new Schema<IIncentivization>({
  batch: { type: Schema.Types.ObjectId, ref: 'Batch', required: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  incentivePoints: { type: Number, default: 0 },
  penaltyPoints: { type: Number, default: 0 },
  extraEvalsCompleted: { type: Number, default: 0 },
});

// unique constraint per student-batch
incentivizationSchema.index({ batch: 1, student: 1 }, { unique: true });

export const Incentivization = model<IIncentivization>('Incentivization', incentivizationSchema);
