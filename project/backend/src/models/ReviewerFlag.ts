import { Schema, model, Document, Types } from "mongoose";

/**
 * ReviewerFlag — raised by the EVALUATOR (reviewer) when they are unsure
 * about how to grade a submission and want the task reassigned to someone else.
 *
 * This is distinct from the existing Flag model, which is raised by the
 * EVALUATEE to dispute a grade they received.
 */
export interface IReviewerFlag extends Document {
  evaluation: Types.ObjectId;          // The evaluation being flagged
  flaggedBy: Types.ObjectId;           // The reviewer who raised the flag
  reassignedTo?: Types.ObjectId;       // The new reviewer after reassignment
  reason: string;                      // Why the reviewer is unsure
  status: "pending" | "reassigned" | "no_one_available";
  createdAt: Date;
  resolvedAt?: Date;
}

const reviewerFlagSchema = new Schema<IReviewerFlag>({
  evaluation:      { type: Schema.Types.ObjectId, ref: "Evaluation", required: true },
  flaggedBy:       { type: Schema.Types.ObjectId, ref: "User",       required: true },
  reassignedTo:    { type: Schema.Types.ObjectId, ref: "User" },
  reason:          { type: String, required: true },
  status: {
    type: String,
    enum: ["pending", "reassigned", "no_one_available"],
    default: "pending",
  },
  createdAt:  { type: Date, default: Date.now },
  resolvedAt: { type: Date },
});

export const ReviewerFlag = model<IReviewerFlag>("ReviewerFlag", reviewerFlagSchema);
