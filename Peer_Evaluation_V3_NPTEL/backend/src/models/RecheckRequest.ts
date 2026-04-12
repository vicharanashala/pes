import { Schema, model, Document, Types } from "mongoose";

export interface IRecheckRequest extends Document {
  student: Types.ObjectId;
  exam: Types.ObjectId;
  evaluator: Types.ObjectId;
  message: string;
  attemptNumber: number;
  status: "open" | "escalated" | "closed";
  createdAt: Date;
  updatedAt: Date;
}

const recheckRequestSchema = new Schema<IRecheckRequest>(
  {
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    exam: { type: Schema.Types.ObjectId, ref: "Exam", required: true },
    evaluator: { type: Schema.Types.ObjectId, ref: "User", required: true },
    message: { type: String, required: true, trim: true },
    attemptNumber: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ["open", "escalated", "closed"],
      default: "open",
    },
  },
  { timestamps: true }
);

recheckRequestSchema.index(
  { student: 1, exam: 1, evaluator: 1, attemptNumber: 1 },
  { unique: true }
);

recheckRequestSchema.index({ student: 1, exam: 1, evaluator: 1, status: 1 });

export const RecheckRequest = model<IRecheckRequest>(
  "RecheckRequest",
  recheckRequestSchema
);