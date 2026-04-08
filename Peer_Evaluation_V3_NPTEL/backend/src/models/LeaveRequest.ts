import { Schema, model, Document, Types } from "mongoose";

export interface ILeaveRequest extends Document {
  exam: Types.ObjectId;
  student: Types.ObjectId;
  status: 'pending' | 'approved' | 'rejected';
  reason?: string;
  requestedAt: Date;
  reviewedBy?: Types.ObjectId;
}

const leaveRequestSchema = new Schema<ILeaveRequest>({
  exam: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  reason: { type: String },
  requestedAt: { type: Date, default: Date.now },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
});

export const LeaveRequest = model<ILeaveRequest>('LeaveRequest', leaveRequestSchema);
